"""Local-only smoke test with real OpenCode and a synthetic model response."""
from hotel.desktop import *
from contextlib import ExitStack
import time
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
class Model(BaseHTTPRequestHandler):
    def log_message(self,*args): pass
    def do_POST(self):
        body=json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        result=dict(id="test",created=1,model="fake",usage={"prompt_tokens":1,"completion_tokens":1,"total_tokens":2})
        if body.get("stream"):
            result.update(object="chat.completion.chunk",choices=[dict(index=0,delta=dict(role="assistant",content="HOTEL_OK"),finish_reason=None)])
            data="data: "+json.dumps(result)+"\n\n"
            result.update(choices=[dict(index=0,delta={},finish_reason="stop")])
            data+="data: "+json.dumps(result)+"\n\ndata: [DONE]\n\n"
            mime="text/event-stream"
        else:
            result.update(object="chat.completion",choices=[dict(index=0,message=dict(role="assistant",content="HOTEL_OK"),finish_reason="stop")])
            data=json.dumps(result)
            mime="application/json"
        self.send_response(200)
        self.send_header("Content-Type",mime)
        self.end_headers()
        self.wfile.write(data.encode())
if __name__=="__main__":
    import hotel.desktop as d
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp, ExitStack() as stack:
        d.DATA=Path(tmp)
        model=ThreadingHTTPServer(("127.0.0.1",0),Model)
        threading.Thread(target=model.serve_forever,daemon=True).start()
        stack.callback(model.server_close)
        stack.callback(model.shutdown)
        os.environ["OPENCODE_CONFIG_CONTENT"]=json.dumps({"enabled_providers":["mock"],"model":"mock/fake","small_model":"mock/fake","provider":{"mock":{"npm":"@ai-sdk/openai-compatible","name":"mock","options":{"apiKey":"fake","baseURL":f"http://127.0.0.1:{model.server_port}/v1"},"models":{"fake":{"name":"fake","tool_call":True}}}}})
        for k in ("DATA","STATE","CONFIG"):os.environ["XDG_"+k+"_HOME"]=str(Path(tmp)/k)
        saved_project = Path(tmp)/"Projeto anterior"
        ide_project = Path(tmp)/"Projeto da IDE"
        saved_project.mkdir()
        ide_project.mkdir()
        state_file = d.DATA/"torre/state.json"
        state_file.parent.mkdir()
        state_file.write_text(json.dumps({"project": str(saved_project)}), encoding="utf8")
        url=start(stack,None,project=ide_project).split("/entrar")[0]
        def call(key,body=None):
            req=Request(url+"/api/"+key,data=json.dumps(body).encode() if body else None,headers={"Authorization":"Bearer "+host.token})
            try:
                with urlopen(req) as r:return json.load(r)
            except HTTPError as e:raise RuntimeError(e.read()[:300])
        state = call("state")
        assert Path(state["project"]) == ide_project
        assert state["project_name"] == ide_project.name
        assert Path(json.loads(state_file.read_text(encoding="utf8"))["project"]) == saved_project
        assert len({layout(role) for role in ROOMS})==len(ROOMS)
        def room(role,plan=None):
            req=Request(url+"/andar",data=json.dumps(plan).encode() if plan else None,
                headers={"Authorization":"Bearer "+host.token,"X-Sala":role})
            with urlopen(req) as r:return json.load(r)
        other=room("revisor")
        plan=room("analista")
        plan["furniture"].pop()
        room("analista",plan)
        for broken in ({**plan,"tiles":"x"*len(plan["tiles"])},{**plan,"furniture":[None]}):
            try:room("analista",broken)
            except HTTPError as error:assert error.code==400
            else:raise AssertionError("Layout inválido aceito")
        room("extra-estudio",other)
        assert room("extra-estudio")==other
        assert room("analista")==plan and room("revisor")==other
        print("Layouts independentes OK")
        call("desk",dict(project=str(ide_project),draft="Rascunho",weather="rain",notes="Use nomes em português",terminal=True))
        desk=call("desk")
        assert desk["draft"]=="Rascunho" and desk["weather"]=="rain" and "terminal" not in desk
        try:call("desk",dict(project=str(saved_project),draft="Outra pasta"))
        except RuntimeError:pass
        else:raise AssertionError("Gravou em outro projeto")
        for _ in range(30):
            if "mock/fake" in call("state")["hotel"]["models"]:break
            time.sleep(.5)
        preview=call("preview",dict(team="__chefe__",mode="read",prompt="Teste local",model="mock/fake"))
        assert preview["roles"] and preview["reason"] and not call("state")["run"]["active"]
        print("Rascunho isolado e previsão sem iniciar agentes OK")
        call("run",dict(team="@analista",mode="read",prompt="Teste local",model="mock/fake"))
        for i in range(90):
            s=call("state")
            if not s["run"]["active"]:break
            time.sleep(1)
        assert Path(s["run"]["project"]) == ide_project
        step=s["run"]["steps"]["analista"]
        print(s["models"][:3],step["status"],step["error"],step["output"][:80])
        assert step["output"]=="HOTEL_OK" and step["session_id"] and s["run"]["parentSessionID"]


        call("settings",dict(provider="mock",smart=True,tiers=dict(intermediario="mock/fake"),profiles={"extra-estudio":dict(name="Laboratório",role="analista",palette=3)}))
        call("run",dict(team="@extra-estudio",mode="read",prompt="Teste do hotel"))
        for _ in range(45):
            s=call("state")
            if not s["run"]["active"]:break
            time.sleep(1)
        assert s["run"]["model"]=="mock/fake" and s["run"]["steps"]["analista"]["output"]=="HOTEL_OK",s["run"]["error"]
        assert s["floors"]["extra-estudio"][0]=="Laboratório"
        assert len(list((d.DATA/"conversas").glob("*.json")))==2
        print("Perfil, memória e roteamento OK")
        call("teams",dict(name="dupla",roles=["analista","arquiteto"],deps={"analista":[],"arquiteto":["analista"]}))
        call("run",dict(team="dupla",mode="read",prompt="Teste da passagem",model="mock/fake"))
        for _ in range(45):
            run=call("state")["run"]
            if not run["active"]:break
            time.sleep(1)
        assert not run["error"],run["error"]
        a,b=run["steps"]["analista"],run["steps"]["arquiteto"]
        assert a["session_id"]!=b["session_id"] and b["output"]=="HOTEL_OK"
        assert "HOTEL_OK" in str(b["inputs"])
        print("Repasse entre subsessões OK")

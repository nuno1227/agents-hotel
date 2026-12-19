// Atalho para criar um elemento com texto e classe, usado pelos painéis.
export function el(tag, text = "", cls = "") {
  const node = document.createElement(tag)
  node.textContent = text
  if (cls) node.className = cls
  return node
}

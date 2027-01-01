const { cards } = JSON.parse(document.getElementById('data').textContent)
const grid = document.getElementById('grid')
function add(parent, tag, cls, text) {
  const node = document.createElement(tag)
  node.className = cls
  if (text) node.textContent = text
  parent.append(node)
  return node
}
for (const { id, title, poster, effects } of cards) {
  const href = 'scenes/' + id + '.html'
  const card = add(grid, 'article', 'scene')
  const cover = add(card, 'a', 'cover')
  cover.href = href
  if (poster) {
    const img = add(cover, 'img', 'poster')
    img.alt = ''
    img.src = 'data:image/png;base64,' + poster
  } else {
    const preview = add(cover, 'iframe', 'preview')
    preview.title = title + ' preview'
    preview.tabIndex = -1
    preview.inert = true
    preview.src = href + '?poster'
  }
  add(cover, 'h2', 'title', title)
  if (id === 'night') add(card, 'p', 'about', 'Explore the forest with Rowan.')
  for (const [key, [label]] of Object.entries(effects)) {
    add(card, 'a', 'link', label).href = href + '#' + key
  }
}

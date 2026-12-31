'use strict'
const $ = (id) => document.getElementById(id)
const { courses, files, illustrations } = JSON.parse($('data').textContent)
$('intro').textContent =
  files +
  ' files · ' +
  illustrations +
  ' illustrations for personal study only. Keep originals separate from production art.'
let filtered = [],
  selected,
  cursor = 0
function image([file, caption]) {
  const img = new Image()
  img.loading = 'lazy'
  img.alt = caption
  img.src = file.split('/').map(encodeURIComponent).join('/')
  return img
}
function show(index) {
  cursor = index
  const n = selected.images.length
  $('art').replaceChildren(
    n ? image(selected.images[index]) : 'Lesson available on the artist’s website.',
  )
  $('number').textContent = index + 1 + ' / ' + n
  $('pages').hidden = n <= 1
  $('prev').disabled = index === 0
  $('next').disabled = index >= n - 1
}
function openLesson(c) {
  selected = c
  $('author').textContent =
    c.code + ' · ' + c.author + (c.code.startsWith('W') ? ' · Pixel Studio diagram' : '')
  document.querySelector('h2').textContent = c.title
  $('exercise').textContent = c.exercise
  $('origin').href = c.page
  show(0)
  $('detail').showModal()
}
function more() {
  const start = $('shelf').childElementCount
  for (const c of filtered.slice(start, start + 16)) {
    const card = document.createElement('button')
    const thumb = document.createElement('div')
    thumb.className = 'thumb'
    thumb.append(c.images.length ? image(c.images[0]) : 'Online lesson ↗')
    const title = document.createElement('strong'),
      source = document.createElement('small')
    title.textContent = c.title
    source.textContent = c.code + ' · ' + c.author.split(' · ')[0]
    card.append(thumb, source, title)
    card.onclick = () => openLesson(c)
    $('shelf').append(card)
  }
  $('more').hidden = $('shelf').childElementCount >= filtered.length
}
const normalize = (s) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
function filter() {
  const terms = normalize($('search').value).trim().split(/\s+/)
  filtered = courses.filter((c) => {
    const words = normalize([c.title, c.original, c.code, c.author, c.tags, c.exercise].join(' '))
    return c.code.startsWith($('group').value) && terms.every((t) => words.includes(t))
  })
  $('result').textContent =
    filtered.length + ' lessons of ' + courses.length + ' · Original titles and keywords'
  $('shelf').replaceChildren()
  more()
}
$('prev').onclick = () => show(cursor - 1)
$('next').onclick = () => show(cursor + 1)
$('close').onclick = () => $('detail').close()
$('more').onclick = more
$('search').oninput = filter
$('group').onchange = filter
filter()

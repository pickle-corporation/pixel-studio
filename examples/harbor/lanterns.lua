-- Assemble the 4 stills captured by the offline WebGL review.
local folder = assert(app.params.folder, "Provide the capture folder")
local join = app.fs.joinPath
local target = join(folder, "Lanterns.aseprite")
assert(not app.fs.isFile(target), "Document already exists: " .. target)
local sprite = Sprite(840, 560, ColorMode.RGB)
local layer = sprite.layers[1]
layer.name = "Surfaces"
local names = {"island"}
local files = {}
for _, name in ipairs(names) do
  for i = 0, 3 do
    local path = join(folder, name .. "-" .. i .. ".png")
    local image = Image{ fromFile=path }
    assert(image.width == sprite.width and image.height == sprite.height)
    local frame = #files == 0 and sprite.frames[1] or sprite:newEmptyFrame()
    frame.duration = 1
    sprite:newCel(layer, frame, image, Point(0, 0))
    table.insert(files, path)
  end
end
for i, name in ipairs(names) do
  local tag = sprite:newTag(4*i-3, 4*i)
  tag.name = name
  tag.repeats = 1
end
sprite:saveAs(target)
sprite:close()
local saved = app.open(target)
assert(#saved.tags == #names and #saved.frames == #files)
for i, path in ipairs(files) do
  local image = Image(840, 560)
  image:drawSprite(saved, i)
  assert(image:isEqual(Image{ fromFile=path }), path)
end
print("Verified", #saved.frames, "frames", #saved.tags, "districts")
saved:close()

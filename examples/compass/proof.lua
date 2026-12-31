-- Verify the two volume documents of the harbour example in Aseprite.
local folder = assert(app.params.folder, "Provide the project folder")
local function proof(kind, name, mode)
  local source = app.fs.joinPath(folder, "reviews", kind, name, mode)
  local target = app.fs.joinPath(folder, name .. "-" .. mode .. ".aseprite")
  assert(not app.fs.isFile(target), "Document already exists: " .. target)
  local file = assert(io.open(app.fs.joinPath(source, "sheet.json"), "r"))
  local sheet = json.decode(file:read("*all"))
  file:close()
  local w, h = sheet.size[1], sheet.size[2]
  local sprite = Sprite(w, h, ColorMode.RGB)
  local atlas = Image{ fromFile=app.fs.joinPath(source, sheet.image) }
  local images, layers = {}, {}
  for i, part in ipairs(sheet.layers) do
    local layer = i == 1 and sprite.layers[1] or sprite:newLayer()
    layer.name = part.title
    layers[i] = layer
    images[i] = Image{ fromFile=app.fs.joinPath(source, part.file) }
  end

  local count = 0
  for _, clip in ipairs(sheet.clips) do
    for _, pose in ipairs(clip.frames) do
      count = count + 1
      local frame = count == 1 and sprite.frames[1] or sprite:newEmptyFrame()
      frame.duration = pose.ms / 1000
      local rect = Rectangle(pose.x, pose.y, w, h)
      for i, image in ipairs(images) do
        local cell = Image(image, rect)
        if not cell:isEmpty() then sprite:newCel(layers[i], frame, cell, Point(0, 0)) end
      end
    end
  end
  -- Appending frames extends a tag ending at the last frame.
  local start = 1
  for _, clip in ipairs(sheet.clips) do
    local tag = sprite:newTag(start, start + #clip.frames - 1)
    start = start + #clip.frames
    tag.name = clip.id
    tag.repeats = clip.loop and 0 or 1
  end
  sprite:saveAs(target)
  sprite:close()

  local saved = app.open(target)
  assert(#saved.layers == #layers and #saved.tags == #sheet.clips and #saved.frames == count)
  local n = 0
  for i, clip in ipairs(sheet.clips) do
    assert(saved.tags[i].name == clip.id and saved.tags[i].fromFrame.frameNumber == n + 1)
    for _, pose in ipairs(clip.frames) do
      n = n + 1
      local result = Image(w, h)
      result:drawSprite(saved, n)
      assert(result:isEqual(Image(atlas, Rectangle(pose.x, pose.y, w, h))), "Pixels at frame " .. n)
      assert(math.floor(saved.frames[n].duration * 1000 + 0.5) == pose.ms, "Timing at frame " .. n)
    end
    assert(saved.tags[i].toFrame.frameNumber == n)
    assert(saved.tags[i].repeats == (clip.loop and 0 or 1))
  end
  print(name, mode, "Verified", n, "frames", #saved.layers, "layers", #saved.tags, "tags")
  saved:close()
end

for _,mode in ipairs({"volume"}) do
  proof("buildings", "compass", mode)
  proof("objects", "mailbox", mode)
end

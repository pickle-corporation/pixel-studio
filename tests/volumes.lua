-- Verify layers, tags, timing and every recomposited image against the exported atlas.
local root = assert(app.params.folder)
local total = 0
for _, engine in ipairs({"ply2d","painted","spritekiln"}) do
  local path = app.fs.joinPath(root,engine)
  local file = assert(io.open(path .. ".json","r"))
  local manifest = json.decode(file:read("*all"))
  file:close()
  local sheet = Image{fromFile=path .. ".png"}
  local doc = app.open(path .. ".aseprite")
  assert(#doc.layers == 5 and #doc.tags == 18 and #doc.frames == 128)
  for i,name in ipairs(manifest.parts) do assert(doc.layers[i].name == name) end
  local i = 0
  for j,clip in ipairs(manifest.clips) do
    local tag = doc.tags[j]
    assert(tag.name == clip.id and tag.fromFrame.frameNumber == i+1)
    assert(tag.repeats == (clip.loop and 0 or 1))
    for _,f in ipairs(clip.frames) do
      i = i+1
      local view = Image(doc.width,doc.height)
      view:drawSprite(doc,i)
      assert(view:isEqual(Image(sheet,Rectangle(f.x,f.y,doc.width,doc.height))),path .. " image " .. i)
      assert(math.abs(doc.frames[i].duration*1000-f.ms)<0.01)
      total = total+1
    end
    assert(tag.toFrame.frameNumber == i)
  end
  doc:close()
end
assert(total == 384)
print("Verified",total,"frames")

-- Reopen both engines and compare every composited frame with its native atlas.
local root = assert(app.params.folder)
local total = 0
for _, preset in ipairs({"arcane", "smoke", "impact", "rain", "sparks"}) do
  for _, engine in ipairs({"studio", "pixelfx"}) do
    local path = app.fs.joinPath(root,preset,engine)
    local file = assert(io.open(path .. ".json","r"))
    local manifest = json.decode(file:read("*all"))
    file:close()
    local sheet = Image{fromFile=path .. ".png"}
    local doc = app.open(path .. ".aseprite")
    assert(#doc.layers == 2 and doc.layers[1].name == "Body" and doc.layers[2].name == "Highlights")
    assert(#doc.tags == 1 and doc.tags[1].name == preset)
    assert(#doc.frames == #manifest.clip.frames)
    assert(doc.tags[1].repeats == (manifest.clip.loop and 0 or 1))
    for i, f in ipairs(manifest.clip.frames) do
      local view = Image(doc.width,doc.height)
      view:drawSprite(doc,i)
      assert(view:isEqual(Image(sheet,Rectangle(f.x,f.y,doc.width,doc.height))),path .. " image " .. i)
      assert(math.abs(doc.frames[i].duration*1000-f.ms)<0.01)
      total = total+1
    end
    doc:close()
  end
end
print("Verified",total,"frames")

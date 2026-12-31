-- Reopen both exports. Compare the full plates, including their hidden pixels.
local root = assert(app.params.folder)
local out = app.fs.joinPath(root,"reviews","scenes","forest")
local decor = app.open(app.fs.joinPath(out,"decor.aseprite"))
assert(#decor.frames == 1 and #decor.layers == 5)
for i,name in ipairs({"Horizon","Road","Streetlamp","Oaks","Undergrowth"}) do
  local reference = Image{fromFile=app.fs.joinPath(root,"sources","planes",name .. ".png")}
  local cel = decor.layers[i]:cel(1)
  assert(cel and cel.position.x == 0 and cel.position.y == 0)
  assert(cel.image:isEqual(reference),name)
end
if app.params.original then
  local image = Image(decor.width,decor.height)
  image:drawSprite(decor,1)
  assert(image:isEqual(Image{fromFile=app.params.original}),"Flattened background does not match")
end
decor:close()
do
  local base = app.fs.joinPath(out,"rowan")
  local atlas = Image{fromFile=base .. ".png"}
  local doc = app.open(base .. ".aseprite")
  assert(#doc.frames == 352)
  for n,frame in ipairs(doc.frames) do
    local cell = Rectangle((n-1)%22*80,math.floor((n-1)/22)*88,80,88)
    assert(doc.layers[1]:cel(n).image:isEqual(Image(atlas,cell)),n)
    assert(math.abs(frame.duration*1000-35)<0.01)
  end
  doc:close()
end
print("Verified 5 planes + 352 walk poses")

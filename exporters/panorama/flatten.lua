local doc = app.open(app.params.input)
assert(doc.width == 80 and doc.height == 88 and #doc.frames == tonumber(app.params.count), "Walk dimensions changed")
assert(doc.colorMode == ColorMode.RGB, "Document RVB attendu")
local atlas = Image(22*80,math.ceil(#doc.frames/22)*88)
for i,f in ipairs(doc.frames) do
  assert(math.abs(f.duration-.035)<.00001,"Frame duration changed")
  atlas:drawSprite(doc,i,Point((i-1)%22*80,math.floor((i-1)/22)*88))
end
atlas:saveAs(app.params.output)
doc:close()
print("PIXEL_OK")

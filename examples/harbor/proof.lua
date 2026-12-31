-- Rebuild the static district documents from a local review, then reopen and compare.
local folder = assert(app.params.folder, "Provide the project folder")
local join = app.fs.joinPath
local function read(path)
  local file = assert(io.open(path, "r"))
  local data = json.decode(file:read("*all"))
  file:close()
  return data
end

local function proof(id, source, map, mode)
  local target = join(folder, id .. "-" .. mode .. ".aseprite")
  assert(not app.fs.isFile(target), "Document already exists: " .. target)
  local kit = join(folder, "reviews", "tilesets", map.tileset)
  local props = read(join(kit, "catalog.json")).props
  local w, h = map.size[1], map.size[2]
  local sprite = Sprite(w, h, ColorMode.RGB)
  local function add(name, path, x, y, first)
    local layer = first and sprite.layers[1] or sprite:newLayer()
    layer.name = name
    sprite:newCel(layer, 1, Image{ fromFile=path }, Point(x, y))
  end
  add("Water", join(source, map.passes.water), 0, 0, true)
  add("Terrain", join(source, map.passes.land), 0, 0)
  add("Details", join(source, map.passes.detail), 0, 0)
  add("Cast shadows", join(source, map.passes.cast), 0, 0)
  add("Contact shadows", join(source, map.passes.contact), 0, 0)
  for _, o in ipairs(map.objects) do
    local p = props[o.name]
    local file = mode == "layers" and p.layers or p.file
    add(o.name .. " (" .. o.x .. ", " .. o.y .. ")", join(kit, file), o.left, o.top)
  end
  sprite:saveAs(target)
  sprite:close()
  local saved = app.open(target)
  assert(#saved.layers == 5 + #map.objects)
  local flat = Image(w, h)
  flat:drawSprite(saved, 1)
  assert(flat:isEqual(Image{ fromFile=join(source, mode .. ".png") }), target)
  print(id, mode, "Verified", #saved.layers, "layers")
  saved:close()
end

for _, id in ipairs({"island"}) do
  local source = join(folder, "reviews", "scenes", id)
  local map = read(join(source, "map.json"))
  for _, mode in ipairs(map.modes) do proof(id, source, map, mode) end
end

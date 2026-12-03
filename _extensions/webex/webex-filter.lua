-- Filtro de webex: botón de las soluciones plegables y dependencias.
local function deps()
  quarto.doc.add_html_dependency({
    name = "webex",
    version = "1.2.0",
    stylesheets = {"resources/webex.css"},
    scripts = {{ path = "resources/webex.js", afterBody = true }}
  })
end

local function Div(el)
  if not quarto.doc.is_format("html") then return nil end
  if el.classes:includes("webex-solution") then
    deps()
    local label = el.attributes["boton"] or "Ver solución"
    el.attributes["boton"] = nil
    el.content:insert(1, pandoc.RawBlock("html", "<button>" .. label .. "</button>"))
    return el
  end
  if el.classes:includes("webex-check") then deps() end
end

-- Ejercicios de huecos en código: ```{.r .huecos respuestas='["a","b"]'}
-- En HTML cada ______ se convierte en una casilla que se corrige al escribir.
local function esc(s)
  return (s:gsub("&", "&amp;"):gsub("<", "&lt;"):gsub(">", "&gt;"))
end

local function CodeBlock(el)
  if not el.classes:includes("huecos") then return nil end
  local resp = {}
  local json = el.attributes["respuestas"] or "[]"
  json = json:gsub("&apos;", "'")
  for item in json:gmatch('"(.-)"') do table.insert(resp, item) end
  if not quarto.doc.is_format("html") then
    el.attributes["respuestas"] = nil
    el.classes = pandoc.List({"r"})
    return el
  end
  deps()
  local i, partes = 0, {}
  local texto = el.text
  local inicio = 1
  while true do
    local a, b = texto:find("______", inicio, true)
    if not a then table.insert(partes, esc(texto:sub(inicio))); break end
    table.insert(partes, esc(texto:sub(inicio, a - 1)))
    i = i + 1
    local r = resp[i] or ""
    local alts = {}
    for alt in (r .. "|"):gmatch("(.-)|") do
      table.insert(alts, '"' .. alt:gsub("\\", "\\\\"):gsub('"', '\\"') .. '"')
    end
    local attr = ("[" .. table.concat(alts, ",") .. "]"):gsub("&", "&amp;"):gsub("'", "&apos;")
    table.insert(partes, string.format(
      "<input class='webex-solveme nospaces hueco-codigo' size='%d' aria-label='Hueco %d: escribe el código que falta' data-answer='%s'/>",
      math.max(#r, 4) + 1, i, attr))
    inicio = b + 1
  end
  return pandoc.RawBlock("html",
    "<div class='huecos'><div class='huecos-etiqueta'>Completa el código · se corrige al escribir</div>" ..
    "<pre class='sourceCode r'><code class='sourceCode r'>" .. table.concat(partes) .. "</code></pre></div>")
end

return { { Div = Div, CodeBlock = CodeBlock } }

import { readFileSync } from 'node:fs'
export const textures = [
  'horizon',
  'route',
  'pole',
  'oak',
  'garden',
  'material',
  'walker',
  'fillPlate',
  'field',
]
// Keep the lighting equations in one place. Only the sampler, coordinates,
// uniform declarations and fragment entry points vary by renderer.
const source = readFileSync(new URL('../../viewer/panorama.frag', import.meta.url), 'utf8')
const body = source
  .slice(source.indexOf('const vec3 fire'))
  .replace('void main(){', 'vec4 scene(vec2 uv){')
  .replace(/ vec2 uv=\(gl_FragCoord[^\n]*\n uv.y=1.-uv.y;/, '')
  .replace(/pixel=(.*?);return;/g, 'return $1;')
  .replace('pixel=vec4(rgb,1.);', 'return vec4(rgb,1.);')
  .replace(/\bhash\b/g, 'psrand')
  .replace(/\bat\(/g, 'samplePlane(')
const uniforms = {
  vec2: 'size lamp res foot hand pose',
  float: 'skyline moon reflection time wind fog rain lum cam cut scale',
  int: 'layer detail',
  vec3: 'soleL soleR',
}
function declarations() {
  return Object.entries(uniforms)
    .flatMap(([type, names]) => names.split(' ').map((n) => 'uniform ' + type + ' ' + n + ';'))
    .join('\n')
}
export function godotShader() {
  return [
    'shader_type canvas_item;',
    'render_mode unshaded, blend_disabled;',
    ...textures
      .filter((n) => n !== 'field')
      .map((n) => 'uniform sampler2D ' + n + ' : repeat_disable, filter_nearest;'),
    declarations(),
    body.replace(
      'return texture(field,p/256.).r;',
      `
 vec2 q=p-.5;
 ivec2 ij=ivec2(floor(q));
 vec2 f=fract(q);
 float a=texelFetch(material,ij&ivec2(255),0).a;
 float b=texelFetch(material,(ij+ivec2(1,0))&ivec2(255),0).a;
 float c=texelFetch(material,(ij+ivec2(0,1))&ivec2(255),0).a;
 float d=texelFetch(material,(ij+ivec2(1))&ivec2(255),0).a;
 return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);`,
    ),
    'void fragment(){ COLOR=scene(UV); }',
  ].join('\n')
}
export function unityShader() {
  const code = (declarations() + '\n' + body)
    .replace(/\bconst vec3 fire/, 'static const vec3 fire')
    .replace(/\bvec([234])\b/g, 'float$1')
    .replaceAll('mod(', 'fmod(')
    .replaceAll('mix(', 'lerp(')
    .replaceAll('fract(', 'frac(')
    .replaceAll('float4(0.)', 'float4(0.,0.,0.,0.)')
    .replace(
      'texture(t,(floor(p)+.5)/size)',
      'tex2Dlod(t,float4((floor(p)+.5)/size*float2(1.,-1.)+float2(0.,1.),0.,0.))',
    )
    .replace('texture(field,p/256.)', 'tex2Dlod(field,float4(p/float2(256.,-256.),0.,0.))')
    .replace(
      'texelFetch(walker,ivec2(floor(uv)+frame),0)',
      'tex2Dlod(walker,float4((floor(uv)+frame+.5)/atlas*float2(1.,-1.)+float2(0.,1.),0.,0.))',
    )
    .replace(
      /\b(linear|local|sample|point|pass|matrix|fixed|time|scale|fog|size|stepper|reflection|material)\b/g,
      'ps_$1',
    )
  return `Shader "PixelStudio/Panorama" {
 SubShader {
 Pass {
 Cull Off ZWrite Off ZTest Always
 CGPROGRAM
 #pragma target 3.5
 #pragma vertex vert_img
 #pragma fragment frag
 #include "UnityCG.cginc"
 uniform float2 atlas;
 ${textures.map((n) => 'sampler2D ' + (n === 'material' ? 'ps_material' : n) + ';').join('\n')}
 ${code}
 float4 frag(v2f_img i):SV_Target {return scene(float2(i.uv.x,1.-i.uv.y));}
 ENDCG
 }
 }
}`
}

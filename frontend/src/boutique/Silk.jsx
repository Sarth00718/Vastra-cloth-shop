import { Canvas, useFrame } from "@react-three/fiber";
import { useMemo } from "react";
function Cloth() {
  const uniforms = useMemo(
    () => ({ time: { value: 0 }, cursor: { value: [0, 0] } }),
    [],
  );
  useFrame(({ clock, pointer }) => {
    uniforms.time.value = clock.elapsedTime;
    uniforms.cursor.value[0] += (pointer.x - uniforms.cursor.value[0]) * 0.06;
    uniforms.cursor.value[1] += (pointer.y - uniforms.cursor.value[1]) * 0.06;
  });
  return (
    <mesh>
      <planeGeometry args={[2, 2, 154, 80]} />
      <shaderMaterial
        uniforms={uniforms}
        vertexShader={`
 uniform float time;
 uniform vec2 cursor;
 varying vec2 tex; varying vec3 world;
 void main(){
 vec2 p=position.xy;
 float u=p.x+.23*p.y+.065*sin(time*.7+p.y*3.)-.17*exp(-5.*distance(cursor,p));
 float height=.11*sin(12.*u+time*.35)+.044*cos(u*24.+p.y)+.017*sin(53.*u-time);
 world=vec3(p.x*2.5,p.y,height);
 tex=vec2(uv.x,uv.y+.09*height+.025*sin(u*12.));
 gl_Position=vec4(p,height,1.);
 }`}
        fragmentShader={`
 varying vec2 tex; varying vec3 world;
 void main(){
 vec3 n=normalize(cross(dFdx(world),dFdy(world)));
 float light=clamp(dot(n,normalize(vec3(.65,.3,1.))),0.,1.);
 float band=abs(tex.y-.144);
 float border=max(1.-smoothstep(.003,.006,abs(band-.06)),step(band,.038)*step(.46,abs(sin(tex.x*230.))+band*9.));
 vec3 base=mix(vec3(.41,.035,.115),vec3(.91,.68,.31),border);
 vec3 color=base*(.32+.75*light)+vec3(.31,.156,.12)*pow(light,15.)+.012*cos(tex.y*850.);
 gl_FragColor=vec4(color,1.);
 }`}
      />
    </mesh>
  );
}
export default function Silk() {
  return (
    <Canvas dpr={[1, 1.4]} style={{ position: "absolute", inset: 0 }}>
      <Cloth />
    </Canvas>
  );
}

"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/cn";
import { useSettings } from "@/lib/hooks/settings";

const VERT = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";

// Rising heat and a few sparks around a glow source. Output is
// premultiplied, so the canvas sits over the page background.
const FRAG = `
precision mediump float;
uniform vec2 r;uniform float t;uniform float k;uniform vec2 c0;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.02+vec2(3.1,1.7);a*=.5;}return s;}
void main(){
  vec2 uv=gl_FragCoord.xy/r;
  vec2 p=uv;p.x*=r.x/r.y;
  vec2 q=vec2(fbm(p*1.5+vec2(0.,-t*.05)),fbm(p*1.5+vec2(5.2,-t*.07)));
  float f=fbm(p*2.1+q*1.5+vec2(0.,-t*.11));
  vec2 d=uv-c0;d.x*=r.x/r.y*.62;
  float m=smoothstep(.62,0.,length(d));
  float v=pow(f,2.4)*m*2.1;
  vec3 deep=vec3(.5,.1,.03),hot=vec3(1.,.48,.24),white=vec3(1.,.86,.62);
  vec3 col=mix(deep,hot,smoothstep(.04,.42,v));
  col=mix(col,white,smoothstep(.6,1.1,v));
  float a=clamp(v,0.,1.)*.85;
  vec2 g=p*vec2(22.,13.);g.y-=t*.55;
  vec2 id=floor(g);vec2 gv=fract(g)-.5;float rn=h(id);
  if(rn>.9){
    vec2 o=vec2(sin(t*(.6+rn)+rn*6.28)*.28,0.);
    float s=smoothstep(.09,0.,length(gv-o))*(.55+.45*sin(t*3.+rn*40.))*m;
    col+=white*s;a+=s;
  }
  a*=smoothstep(0.,.22,uv.y)*k;
  gl_FragColor=vec4(col*a,a);
}`;

/**
 * A slow field of heat behind the hero. Decorative only: hidden from
 * assistive technology, paused off screen and in background tabs, and drawn
 * as one still frame when motion is reduced. Without WebGL the CSS glow
 * underneath it is all that shows.
 */
export function EmberField({ className }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { reducedMotion, theme } = useSettings();

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const gl = canvas.getContext("webgl", { premultipliedAlpha: true, antialias: false });
    if (!gl) return;

    const sh = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return s;
    };
    const prog = gl.createProgram()!;
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "p");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const uR = gl.getUniformLocation(prog, "r");
    const uT = gl.getUniformLocation(prog, "t");
    const uK = gl.getUniformLocation(prog, "k");
    const uC = gl.getUniformLocation(prog, "c0");

    const light = document.documentElement.dataset.theme === "light";
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
      const w = Math.max(1, Math.floor(canvas.clientWidth * dpr * 0.6));
      const h = Math.max(1, Math.floor(canvas.clientHeight * dpr * 0.6));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        gl.viewport(0, 0, w, h);
      }
      // The glow sits behind the scene: right of centre on wide screens,
      // centred and lower on narrow ones.
      const wide = canvas.clientWidth >= 1024;
      gl.uniform2f(uC, wide ? 0.73 : 0.5, wide ? 0.5 : 0.3);
      gl.uniform2f(uR, w, h);
      gl.uniform1f(uK, light ? 0.5 : 1);
    };

    let raf = 0;
    let visible = true;
    const t0 = performance.now();
    const draw = (now: number) => {
      resize();
      gl.uniform1f(uT, (now - t0) / 1000 + 20);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    const loop = (now: number) => {
      draw(now);
      if (visible && !document.hidden) raf = requestAnimationFrame(loop);
    };
    const start = () => {
      cancelAnimationFrame(raf);
      if (reducedMotion) draw(performance.now());
      else raf = requestAnimationFrame(loop);
    };
    const io = new IntersectionObserver(([e]) => {
      visible = !!e?.isIntersecting;
      if (visible) start();
    });
    io.observe(canvas);
    document.addEventListener("visibilitychange", start);
    window.addEventListener("resize", start);
    start();
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      document.removeEventListener("visibilitychange", start);
      window.removeEventListener("resize", start);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    };
  }, [reducedMotion, theme]);

  return <canvas ref={ref} aria-hidden="true" className={cn("pointer-events-none", className)} />;
}

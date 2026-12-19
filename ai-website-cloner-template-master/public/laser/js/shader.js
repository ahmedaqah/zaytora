/* خلفية حرير بوردو وذهبي (WebGL). تتحرك ببطء وتتفاعل مع المؤشر كنقطة ليزر. */
(function(){
"use strict";
var VS="attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
var FS=[
"precision mediump float;",
"uniform vec2 r;uniform float t;uniform vec2 m;uniform float s;",
"float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}",
"float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);",
" return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}",
"float fbm(vec2 p){float a=.5,v=0.;for(int i=0;i<5;i++){v+=a*n(p);p=p*2.02+vec2(3.1,1.7);a*=.5;}return v;}",
"void main(){",
" vec2 uv=gl_FragCoord.xy/r;vec2 q=uv*vec2(r.x/r.y,1.)*1.25;",
" float tt=t*.05;",
" vec2 w=vec2(fbm(q+vec2(0.,tt)),fbm(q+vec2(5.2,1.3)-tt));",
" float f=fbm(q+2.2*w+vec2(tt*.5));",
" vec3 c0=vec3(.07,.004,.02);vec3 c1=vec3(.42,.0,.07);vec3 g=vec3(.91,.77,.54);",
" vec3 col=mix(c0,c1,smoothstep(.25,.85,f));",
" float ridge=pow(smoothstep(.58,.82,f),2.5);",
" col+=g*ridge*.32;",
" col+=vec3(.55,.08,.14)*smoothstep(.4,.9,w.x)*.18;",
" vec2 d=(uv-m)*vec2(r.x/r.y,1.);float L=length(d);",
" col+=g*(.22/(1.+L*L*70.))+vec3(1.,.8,.5)*(.05/(1.+L*L*900.));",
" col*=1.-.35*s;",
" gl_FragColor=vec4(col,1.);",
"}"].join("\n");

function Silk(canvas){
  var gl=canvas.getContext("webgl",{antialias:false,alpha:false,powerPreference:"low-power"});
  if(!gl)return null;
  function sh(type,src){var o=gl.createShader(type);gl.shaderSource(o,src);gl.compileShader(o);return gl.getShaderParameter(o,gl.COMPILE_STATUS)?o:null;}
  var v=sh(gl.VERTEX_SHADER,VS),f=sh(gl.FRAGMENT_SHADER,FS);
  if(!v||!f)return null;
  var pr=gl.createProgram();gl.attachShader(pr,v);gl.attachShader(pr,f);gl.linkProgram(pr);
  if(!gl.getProgramParameter(pr,gl.LINK_STATUS))return null;
  gl.useProgram(pr);
  var b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  var loc=gl.getAttribLocation(pr,"p");gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
  var U={r:gl.getUniformLocation(pr,"r"),t:gl.getUniformLocation(pr,"t"),m:gl.getUniformLocation(pr,"m"),s:gl.getUniformLocation(pr,"s")};
  var scale=(matchMedia("(pointer:coarse)").matches?.4:.55),run=false,t0=performance.now(),mx=.5,my=.5,tx=.5,ty=.5,sc=0,raf=0;
  function size(){
    var w=Math.max(2,Math.floor(canvas.clientWidth*scale*Math.min(devicePixelRatio||1,1.5))),h=Math.max(2,Math.floor(canvas.clientHeight*scale*Math.min(devicePixelRatio||1,1.5)));
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;gl.viewport(0,0,w,h);}
  }
  function frame(){
    if(!run)return;
    size();
    mx+=(tx-mx)*.06;my+=(ty-my)*.06;
    gl.uniform2f(U.r,canvas.width,canvas.height);
    gl.uniform1f(U.t,(performance.now()-t0)/1000);
    gl.uniform2f(U.m,mx,my);gl.uniform1f(U.s,sc);
    gl.drawArrays(gl.TRIANGLES,0,3);
    raf=requestAnimationFrame(frame);
  }
  canvas.addEventListener("webglcontextlost",function(e){e.preventDefault();run=false;});
  return {
    start:function(){if(run)return;run=true;raf=requestAnimationFrame(frame);},
    stop:function(){run=false;cancelAnimationFrame(raf);},
    pointer:function(x,y){tx=x;ty=1-y;},
    dim:function(v){sc=v;},
    once:function(){run=true;frame();run=false;}
  };
}
window.Silk=Silk;
})();

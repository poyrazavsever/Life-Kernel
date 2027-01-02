// Orthographic view of two folded surfaces. Only the linked stage anchors encode data.
// The surrounding contours, fibres and reticle are decorative, never a score.
const { sin, cos, pow, abs, PI } = Math;
export function drawNetwork(canvas, anchors) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return false;
  canvas.width = 1280;
  canvas.height = 1060;
  ctx.scale(2,2);
  ctx.translate(320,265);
  let seed = 117;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const circle = (x,y,r) => { ctx.beginPath(); ctx.arc(x,y,r,0,2*PI); };
  const halo = (x,y,r,color) => {
    const g = ctx.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color); g.addColorStop(1,"transparent");
    ctx.fillStyle = g; ctx.fillRect(x-r,y-r,2*r,2*r);
  };
  ctx.globalCompositeOperation = "lighter";
  halo(0,-10,252,"#23619763");
  for (let i=0;i<180;i++) {
    const a = i*PI/90, r = i%15 ? 232 : 222;
    ctx.strokeStyle = i%15 ? "#87bcdf46" : "#addfff90";
    ctx.beginPath(); ctx.moveTo(r*cos(a), r*sin(a)); ctx.lineTo(236*cos(a),236*sin(a)); ctx.stroke();
  }
  for (const r of [211,226,250]) {
    circle(0,0,r); ctx.strokeStyle = "#7eb6dd26"; ctx.stroke();
  }
  for (let i=0;i<850;i++) {
    ctx.fillStyle = random() < .96 ? "#87c6ff44" : "#ffd4abb0";
    ctx.fillRect(random()*620-310,random()*510-255,random()*1.6,1);
  }
  // A rippled meridian grid with a flattened medial wall and a narrow fissure.
  for (const side of [-1,1]) {
    const field = (a,b) => {
      const u = cos(a)*cos(b), v = sin(b), z = sin(a)*cos(b);
      const ridge = sin(13*u+4*sin(5*v+2*z)+2*cos(z*7)+side) + .85*cos(14*v+3*sin(5*z+u*3)) + .55*sin(16*z+4*v);
      const fold = 1 - .113*Math.exp(-ridge*ridge*4) + .022*sin(10*u-8*v+3*z);
      const x = (6+174*pow((cos(a)+1)/2,.88)*fold*pow(Math.max(0,cos(b)),.68)*(1-.12*v));
      const y = 176*v*fold+9*u+7*sin(3*z)-7;
      return [side*x+z*10, y+z*19, z, ridge];
    };
    for (let i=0;i<170;i++) {
      const a = i/169*PI;
      ctx.beginPath();
      for (let j=0;j<=170;j++) {
        const [x,y] = field(a,(j/170-.5)*PI);
        ctx.lineTo(x,y);
      }
      ctx.strokeStyle = i%5 ? "#8bcaff22" : "#bef0ff55";
      ctx.lineWidth = i%5 ? .48 : .72;
      ctx.stroke();
    }
    for (let j=0;j<130;j++) {
      const b = (j/130-.5)*PI;
      ctx.beginPath();
      for (let i=0;i<160;i++) {
        const [x,y] = field(i*PI/159,b);
        ctx.lineTo(x,y);
      }
      ctx.strokeStyle = "#a5d8ff25"; ctx.lineWidth = .48; ctx.stroke();
    }
    for (let i=0;i<24000;i++) {
      const [x,y,z,ridge] = field(random()*PI,Math.asin(random()*2-1));
      const size = random()**4 * 1.35 + .4;
      ctx.fillStyle = abs(ridge) < .3 ? "#5886c04f" : z < .25 ? "#ccefffba" : "#b9e3ff77";
      ctx.fillRect(x+random()*3,y+random()*3,size,size);
    }
    // Fibres converge below the two lobes.
    for (let i=0;i<200;i++) {
      const [x,y] = field(random()*PI,random()*.85);
      ctx.beginPath(); ctx.moveTo(x,y);
      ctx.bezierCurveTo(x*.7,110+random()*42,side*random()*12,110,side*(6+random()*21),185+random()*16);
      ctx.strokeStyle = "#72c4ff21"; ctx.lineWidth = .55; ctx.stroke();
    }
  }
  for (const {x,y,warm} of anchors) {
    const color = warm ? "#ff9a5b" : "#85daff";
    halo(x,y,58,color+"85");
    for (let i=0;i<52;i++) {
      const a = random()*PI*2, r = 10+random()*44;
      const x1=x+cos(a)*r, y1=y+sin(a)*r;
      ctx.strokeStyle = color+"73"; ctx.lineWidth = .8;
      ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(x1,y1); ctx.stroke();
      circle(x1,y1,random()*1.8); ctx.fillStyle=color+"aa"; ctx.fill();
    }
    circle(x,y,9); ctx.strokeStyle=color; ctx.lineWidth=1; ctx.stroke();
    circle(x,y,4); ctx.fillStyle="#fff"; ctx.fill();
  }
  return true;
}

// Draw the foil separately so erasing it never erases the flying gold flecks.
export function animatePackage(root) {
  const list = root.querySelector('.included-list');
  const price = root.querySelector('.starting-price');
  const last = list.lastElementChild.querySelector('svg');
  const layer = document.createElement('canvas');
  const foil = document.createElement('canvas');
  const ctx = layer.getContext('2d'), gold = foil.getContext('2d');
  if (!ctx || !gold) return;
  layer.className = 'price-foil';
  layer.setAttribute('aria-hidden','true');
  const w = price.offsetWidth, h = price.offsetHeight;
  if (!w || !h) return;
  for (const c of [foil,layer]) {
    c.width = (w+36)*2;
    c.height = (h+36)*2;
    c.getContext('2d').scale(2,2);
  }
  gold.beginPath();
  gold.roundRect(18,18,w,h,13);
  gold.clip();
  const tint = gold.createLinearGradient(0,0,w,h);
  ['#b67a24','#ffed9e','#d99f43','#fff3ba','#c68b2b'].forEach((v,i)=>tint.addColorStop(i/4,v));
  gold.fillStyle=tint;
  gold.fillRect(18,18,w,h);
  for(let i=0;i<w*h/3;i++){
    gold.fillStyle=Math.random()<.5?'#fff9b944':'#743a0022';
    gold.fillRect(18+Math.random()*w,18+Math.random()*h,1,.8);
  }
  gold.fillStyle='#794312';
  gold.textAlign='center';
  gold.font='bold 18px Georgia';
  gold.fillText('✦   ✦   ✦',18+w/2,24+h/2);
  gold.globalCompositeOperation='destination-out';
  ctx.drawImage(foil,0,0,w+36,h+36);
  price.append(layer);
  root.classList.add('waiting-checks');

  let frame, startTime, previous=0, checked=false, visible=false;
  const particles=[];
  function draw(now){
    startTime ??= now;
    const progress=Math.min(1,(now-startTime)/2300);
    // Overlapping diagonal strokes, with a rough edge and no gaps on slow frames.
    for(;previous<=Math.ceil(progress*600);previous++){
      const t=previous/600;
      const y=(.5-.5*Math.cos(t*Math.PI*16))*(h+16)-8;
      const x=t*(w+96)-48+(h/2-y)*.35;
      const radius=(w+96)/14+Math.random()*4;
      gold.beginPath();
      gold.arc(18+x,18+y,radius,0,Math.PI*2);
      gold.fill();
      if(previous%3===0 && x>0 && x<w){
        particles.push({x:x+18,y:y+18,born:now,vx:Math.random()*100-45,vy:-Math.random()*115,r:1+Math.random()*3});
      }
    }
    ctx.clearRect(0,0,w+36,h+36);
    if(progress<1) ctx.drawImage(foil,0,0,w+36,h+36);
    ctx.save();
    ctx.shadowColor='#ffb329';
    ctx.shadowBlur=9;
    for(const p of particles){
      const age=(now-p.born)/1000;
      if(age>.48) continue;
      ctx.globalAlpha=1-age/.48;
      ctx.fillStyle=p.r>2?'#fff7b2':'#ffbd35';
      const x=p.x+p.vx*age,y=p.y+p.vy*age+180*age*age;
      ctx.fillRect(x-p.r,y-.7,p.r*2,1.4);
      ctx.fillRect(x-.7,y-p.r,1.4,p.r*2);
    }
    ctx.restore();
    if(progress===1)price.classList.add('gold-finish');
    if(now-startTime<2800)frame=requestAnimationFrame(draw);
    else layer.remove();
  }
  function reveal(){
    if(checked && visible && !frame){
      observer.disconnect();
      frame=requestAnimationFrame(draw);
    }
  }
  function done(event){
    if(event.animationName!=='tick-light')return;
    checked=true;
    reveal();
  }
  last.addEventListener('animationend',done);
  const observer=new IntersectionObserver(entries=>{
    for(const entry of entries){
      if(entry.target===price)visible=entry.isIntersecting;
      if(entry.isIntersecting){
        root.classList.remove('waiting-checks');
        list.classList.add('draw-checks');
      }
    }
    reveal();
  },{rootMargin:'0px 0px -6% 0px'});
  function start(){
    observer.observe(list);
    observer.observe(price);
  }
  if(document.documentElement.dataset.curtain)window.addEventListener('curtain-ended',start,{once:true});
  else start();
  function dispose(event){
    if(event && !event.target.closest("button,a"))return;
    cancelAnimationFrame(frame);
    observer.disconnect();
    layer.remove();
    root.classList.remove('waiting-checks');
    window.removeEventListener('curtain-ended',start);
    last.removeEventListener('animationend',done);
    root.removeEventListener('click',dispose);
  }
  root.addEventListener('click',dispose);
  return dispose;
}

import React, { useEffect, useRef, useState } from "react";
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform
} from "framer-motion";

const FRAME_COUNT = 235;
const FRAME_FOLDER = "/frames-web";
const frameUrl = (index) => `${FRAME_FOLDER}/frame-${String(index).padStart(3, "0")}.webp`;
const CART_KEY = "clothland-demo-cart";
const PRICE = 129;

const mockVariants = [
  ["Cognac","S",true],["Cognac","M",true],["Cognac","L",false],["Cognac","XL",true],
  ["Black","S",true],["Black","M",true],["Black","L",true],["Black","XL",false],
  ["Taupe","S",false],["Taupe","M",true],["Taupe","L",true],["Taupe","XL",true]
].map(([color,size,available]) => ({ id:`${color}-${size}`, color, size, available, price:PRICE }));

function HeroSequence() {
  const storyRef = useRef(null);
  const canvasRef = useRef(null);
  const reduced = useReducedMotion();
  const [loaded,setLoaded] = useState(0);
  const [ready,setReady] = useState(false);
  const { scrollYProgress } = useScroll({ target:storyRef, offset:["start start","end end"] });
  const progress = useSpring(scrollYProgress,{ stiffness:70,damping:24,mass:.5 });

  useEffect(()=>{
    let count=0;
    const images=[];
    for(let i=1;i<=FRAME_COUNT;i++){
      const image=new Image();
      const done=()=>{count++;setLoaded(Math.round(count/FRAME_COUNT*100));if(count===FRAME_COUNT)setReady(true)};
      image.onload=done;image.onerror=done;image.src=frameUrl(i);
      images.push(image);
    }
  },[]);

  useEffect(()=>{
    const canvas=canvasRef.current;
    if(!canvas)return;
    const ctx=canvas.getContext("2d",{alpha:false});
    let width=0,height=0,raf;
    const images=new Map();
    for(let i=1;i<=FRAME_COUNT;i++){const img=new Image();img.src=frameUrl(i);images.set(i,img)}
    const resize=()=>{
      const rect=canvas.getBoundingClientRect();
      const dpr=Math.min(window.devicePixelRatio||1,2);
      width=rect.width;height=rect.height;
      canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
      ctx.setTransform(dpr,0,0,dpr,0,0);
    };
    const draw=()=>{
      const index=Math.max(1,Math.min(FRAME_COUNT,Math.round(reduced?1:progress.get()*FRAME_COUNT)));
      const image=images.get(index);
      if(image?.complete&&image.naturalWidth){
        const scale=Math.min(width*.84/image.naturalWidth,height*.84/image.naturalHeight);
        const w=image.naturalWidth*scale,h=image.naturalHeight*scale;
        ctx.fillStyle="#050505";ctx.fillRect(0,0,width,height);
        ctx.drawImage(image,(width-w)/2,(height-h)/2,w,h);
      }
      raf=requestAnimationFrame(draw);
    };
    resize();window.addEventListener("resize",resize);draw();
    return()=>{cancelAnimationFrame(raf);window.removeEventListener("resize",resize)};
  },[progress,reduced]);

  const beat=(range,enter,exit)=>({
    opacity:useTransform(progress,[range[0],enter,exit,range[1]],[0,1,1,0]),
    y:useTransform(progress,[range[0],enter,exit,range[1]],reduced?[0,0,0,0]:[28,0,0,-28]),
    scale:useTransform(progress,[range[0],enter,exit,range[1]],reduced?[1,1,1,1]:[.96,1,1,1.04]),
    filter:useTransform(progress,[range[0],enter,exit,range[1]],reduced?["blur(0px)","blur(0px)","blur(0px)","blur(0px)"]:["blur(8px)","blur(0px)","blur(0px)","blur(8px)"]),
    rotateX:useTransform(progress,[range[0],enter,exit,range[1]],reduced?[0,0,0,0]:[5,0,0,-5]),
    visibility:useTransform(progress,[range[0],enter,exit,range[1]],["hidden","visible","visible","hidden"]),
    pointerEvents:useTransform(progress,[range[0],enter,exit,range[1]],["none","auto","auto","none"])
  });
  const hero=beat([0,.16],.025,.11),left=beat([.13,.40],.18,.35),right=beat([.38,.66],.43,.61),detail=beat([.63,.86],.68,.81),final=beat([.84,1],.87,.98);
  const canvasY=useTransform(progress,[0,1],[0,-36]),glowY=useTransform(progress,[0,1],[0,-18]);

  return <section className="story" ref={storyRef} id="overview">
    <div className="hero-stage">
      <motion.canvas ref={canvasRef} id="sequence" style={{y:reduced?0:canvasY}} aria-label="Animated faux leather bomber jacket"/>
      <motion.div className="jacket-glow" style={{y:reduced?0:glowY}}/>
      <div className="grain"/>
      {!ready&&<div className="loader" role="status"><div className="loader-mark">CLOTHLAND</div><div className="loader-track"><span style={{width:`${loaded}%`}}/></div><div className="loader-percent">{loaded}%</div></div>}
      <motion.div className="progress" style={{opacity:useTransform(progress,[0,.02,.98,1],[0,1,1,0])}}><motion.span style={{height:useTransform(progress,[0,1],["0%","100%"])}}/></motion.div>
      <motion.div className="beat beat-hero" style={hero}><p className="eyebrow">No. 01 / Outerwear</p><h1>The Bomber Jacket.</h1><p className="lead">Cut for the city. Built to move.</p><p className="support">Placeholder editorial copy for the Clothland bomber.</p></motion.div>
      <motion.div className="beat beat-left" style={left} id="craftsmanship"><p className="eyebrow">Construction / 01</p><h2>Crafted layer<br/>by layer.</h2><p>Structured for a clean silhouette, with considered reinforcement and balanced proportions.</p><div className="spec-row"><span>Structured shell</span><span>Reinforced seams</span></div></motion.div>
      <motion.div className="beat beat-right" style={right} id="materials"><p className="eyebrow">Materials / 02</p><h2>Soft inside.<br/>Sharp outside.</h2><ul><li>Smooth quilted lining</li><li>Lightweight layered construction</li><li>Faux leather outer shell</li></ul></motion.div>
      <motion.div className="beat beat-left" style={detail} id="details"><p className="eyebrow">Hardware / 03</p><h2>Details that<br/>hold up.</h2><p>Purposeful hardware and ribbing, completed with functional pockets.</p></motion.div>
      <motion.div className="beat beat-final" style={final} id="shop"><p className="eyebrow">The Faux Leather Bomber / 01</p><h2>Wear it your way.</h2><p>Placeholder product launch copy.</p><a className="primary" href="#featured"><span>Shop the Bomber</span></a></motion.div>
    </div>
  </section>;
}

const reveal={initial:{opacity:0,y:32,rotateX:5},whileInView:{opacity:1,y:0,rotateX:0},viewport:{once:true,amount:.12},transition:{duration:.7,ease:[.2,.75,.25,1]}};
function RevealSection({className="",children,id}){return <motion.section id={id} className={className} {...reveal}>{children}</motion.section>}

function ProductGallery({reduced}) {
  const [frame,setFrame]=useState(1);
  const mx=useMotionValue(0),my=useMotionValue(0);
  const rx=useSpring(useTransform(my,[-.5,.5],[7,-7]),{stiffness:180,damping:20});
  const ry=useSpring(useTransform(mx,[-.5,.5],[-7,7]),{stiffness:180,damping:20});
  return <div className="product-gallery">
    <div className="thumbnail-list">{[1,60,120,180].map(n=><button key={n} className={`thumb ${frame===n?"active":""}`} onClick={()=>setFrame(n)}><img src={frameUrl(n)} alt={`Bomber jacket frame ${n}`} loading="lazy"/></button>)}</div>
    <motion.div className="main-image" onMouseMove={e=>{if(reduced)return;const r=e.currentTarget.getBoundingClientRect();mx.set((e.clientX-r.left)/r.width-.5);my.set((e.clientY-r.top)/r.height-.5)}} onMouseLeave={()=>{mx.set(0);my.set(0)}} style={reduced?{}:{rotateX:rx,rotateY:ry,transformPerspective:1200}}>
      <AnimatePresence mode="wait"><motion.img key={frame} src={frameUrl(frame)} alt="Faux leather bomber jacket" initial={{opacity:0,scale:.985}} animate={{opacity:1,scale:1}} exit={{opacity:0,scale:1.015}} transition={{duration:.28}}/></AnimatePresence>
    </motion.div>
  </div>;
}

function CartDrawer({open,onClose,cart,onUpdate,onRemove,onCheckout}) {
  return <AnimatePresence>
    {open&&<>
      <motion.div className="drawer-backdrop open" onClick={onClose} initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}}/>
      <motion.aside className="cart-drawer open" role="dialog" aria-modal="true" aria-label="Your cart" initial={{x:"100%"}} animate={{x:0}} exit={{x:"100%"}} transition={{duration:.38,ease:[.2,.75,.25,1]}}>
        <div className="drawer-header"><h2>Your Cart</h2><button className="icon-button" onClick={onClose} aria-label="Close cart">×</button></div>
        <div className="cart-items">{!cart.lines.length?<p className="cart-empty">Your cart is empty.</p>:cart.lines.map(line=><div className="cart-item" key={line.id}>
          <img src={frameUrl(line.frame)} alt={line.title}/>
          <div><h3>{line.title}</h3><p>{line.color} / {line.size}</p><div className="cart-item-controls"><button onClick={()=>onUpdate(line.id,Math.max(1,line.quantity-1))}>−</button><span>{line.quantity}</span><button onClick={()=>onUpdate(line.id,line.quantity+1)}>+</button></div></div>
          <button className="remove-item" onClick={()=>onRemove(line.id)} aria-label={`Remove ${line.title}`}>×</button>
        </div>)}</div>
        <div className="cart-footer"><div><span>Subtotal</span><strong>${cart.subtotal.toFixed(2)}</strong></div><button className="checkout" disabled={!cart.lines.length} onClick={onCheckout}>Checkout</button></div>
      </motion.aside>
    </>}
  </AnimatePresence>;
}

function Checkout({cart,onClose,onPlaced,onClearCart}) {
  const [shipping,setShipping]=useState("standard");
  const [payment,setPayment]=useState("delivery");
  const [submitted,setSubmitted]=useState(false);
  const [confirmedCart] = useState(cart);
  const subtotal=cart.subtotal;
  const shippingCost=shipping==="express"?18:subtotal>=150?0:8;
  const total=subtotal+shippingCost;
  const submit=(event)=>{
    event.preventDefault();
    if(!event.currentTarget.reportValidity())return;
    setSubmitted(true);
    onClearCart();
  };
  if(submitted){
    const orderNumber=`CL-${Math.floor(100000+Math.random()*900000)}`;
    return <motion.div className="checkout-overlay" initial={{opacity:0}} animate={{opacity:1}}>
      <motion.div className="checkout-success" initial={{opacity:0,y:24,scale:.98}} animate={{opacity:1,y:0,scale:1}}>
        <div className="success-mark">✓</div><p className="eyebrow">Demo order confirmed</p><h2>Thank you.</h2><p className="order-number">Order {orderNumber}</p>
        <div className="success-summary"><span>{confirmedCart.itemCount} item{confirmedCart.itemCount===1?"":"s"} in this demo order</span><strong>${(confirmedCart.subtotal + (shipping==="express"?18:confirmedCart.subtotal>=150?0:8)).toFixed(2)}</strong></div>
        <button className="place-order" onClick={()=>onPlaced(orderNumber)}>Continue shopping</button><p className="demo-footer">Demo store. No real orders are processed.</p>
      </motion.div>
    </motion.div>;
  }
  return <motion.div className="checkout-overlay" initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}}>
    <motion.div className="checkout-shell" initial={{opacity:0,y:24}} animate={{opacity:1,y:0}} exit={{opacity:0,y:24}} transition={{duration:.35}}>
      <header className="checkout-header"><a className="brand">CLOTHLAND</a><button onClick={onClose}>← Back to cart</button></header>
      <form className="checkout-layout" onSubmit={submit}>
        <div className="checkout-form">
          <p className="eyebrow">Secure demo checkout</p><h2>Checkout</h2>
          <fieldset><legend>Contact</legend><label>Email address<input name="email" type="email" required placeholder="you@example.com"/></label></fieldset>
          <fieldset><legend>Shipping address</legend><div className="field-grid"><label>First name<input name="first" required/></label><label>Last name<input name="last" required/></label></div><label>Address<input name="address" required placeholder="Street address"/></label><div className="field-grid"><label>City<input name="city" required/></label><label>Postal code<input name="postal" required/></label></div><label>Country<select name="country" required defaultValue=""><option value="" disabled>Select country</option><option>United States</option><option>United Kingdom</option><option>Canada</option><option>Australia</option></select></label></fieldset>
          <fieldset><legend>Shipping method</legend><label className="choice"><input type="radio" name="shipping" value="standard" checked={shipping==="standard"} onChange={()=>setShipping("standard")}/><span><b>Standard</b><small>3–5 business days</small></span><strong>{subtotal>=150?"Free": "$8.00"}</strong></label><label className="choice"><input type="radio" name="shipping" value="express" checked={shipping==="express"} onChange={()=>setShipping("express")}/><span><b>Express</b><small>1–2 business days</small></span><strong>$18.00</strong></label></fieldset>
          <fieldset><legend>Payment — mock only</legend><label className="choice"><input type="radio" name="payment" value="delivery" checked={payment==="delivery"} onChange={()=>setPayment("delivery")}/><span><b>Pay on delivery</b><small>Demo payment method</small></span></label><label className="choice"><input type="radio" name="payment" value="card" checked={payment==="card"} onChange={()=>setPayment("card")}/><span><b>Card (demo)</b><small>No real card details collected</small></span></label></fieldset>
          <button className="place-order" type="submit">Place demo order</button><p className="demo-footer">Demo store. No real orders are processed.</p>
        </div>
        <aside className="order-summary"><p className="eyebrow">Order summary</p>{cart.lines.map(line=><div className="summary-line" key={line.id}><img src={frameUrl(line.frame)} alt={line.title}/><div><b>{line.title}</b><small>{line.color} / {line.size} · Qty {line.quantity}</small></div><strong>${(line.price*line.quantity).toFixed(2)}</strong></div>)}<div className="summary-totals"><p><span>Subtotal</span><strong>${subtotal.toFixed(2)}</strong></p><p><span>Shipping</span><strong>${shippingCost.toFixed(2)}</strong></p><p className="total"><span>Total</span><strong>${total.toFixed(2)}</strong></p></div></aside>
      </form>
    </motion.div>
  </motion.div>;
}

export default function App(){
  const reduced=useReducedMotion();
  const [cart,setCart]=useState(()=>{try{return JSON.parse(localStorage.getItem(CART_KEY))||{lines:[],subtotal:0,itemCount:0}}catch{return{lines:[],subtotal:0,itemCount:0}}});
  const [drawer,setDrawer]=useState(false);
  const [checkoutOpen,setCheckoutOpen]=useState(false);
  const [color,setColor]=useState("Cognac"),[size,setSize]=useState("M"),[quantity,setQuantity]=useState(1);
  const [navScrolled,setNavScrolled]=useState(false);

  useEffect(()=>{
    const onScroll=()=>setNavScrolled(window.scrollY>28);
    onScroll();
    window.addEventListener("scroll",onScroll,{passive:true});
    return()=>window.removeEventListener("scroll",onScroll);
  },[]);

  const persist=(next)=>{setCart(next);localStorage.setItem(CART_KEY,JSON.stringify(next))};
  const recalculate=(lines)=>{const subtotal=lines.reduce((sum,line)=>sum+line.price*line.quantity,0);const itemCount=lines.reduce((sum,line)=>sum+line.quantity,0);return{lines,subtotal,itemCount}};
  const addToCart=()=>{
    const variant=mockVariants.find(v=>v.color===color&&v.size===size);
    if(!variant?.available)return;
    const id=`${color}-${size}`;
    const existing=cart.lines.find(line=>line.id===id);
    const lines=existing?cart.lines.map(line=>line.id===id?{...line,quantity:line.quantity+quantity}:line):[...cart.lines,{id,title:"Faux Leather Bomber Jacket",color,size,price:PRICE,quantity,frame:1}];
    persist(recalculate(lines));setDrawer(true);
  };
  const buyNow=()=>{
    const variant=mockVariants.find(v=>v.color===color&&v.size===size);
    if(!variant?.available)return;
    const id=`${color}-${size}`;
    const existing=cart.lines.find(line=>line.id===id);
    const lines=existing?cart.lines.map(line=>line.id===id?{...line,quantity:line.quantity+quantity}:line):[...cart.lines,{id,title:"Faux Leather Bomber Jacket",color,size,price:PRICE,quantity,frame:1}];
    persist(recalculate(lines));
    setDrawer(false);
    setCheckoutOpen(true);
  };
  const updateQuantity=(id,next)=>{persist(recalculate(cart.lines.map(line=>line.id===id?{...line,quantity:next}:line)))};
  const removeLine=(id)=>{persist(recalculate(cart.lines.filter(line=>line.id!==id)))};
  const openCheckout=()=>{if(cart.lines.length){setDrawer(false);setCheckoutOpen(true)}};
  const placed=()=>{persist({lines:[],subtotal:0,itemCount:0});setCheckoutOpen(false)};
  const clearCart=()=>persist({lines:[],subtotal:0,itemCount:0});

  const cardData=[[30,"Structured Bomber"],[80,"Lightweight Jacket"],[150,"Quilted Layer"],[220,"Utility Jacket"]];
  return <>
    <div className="announcement">Free shipping on orders over $150 <span>Demo offer</span></div>
    <header className={`nav ${navScrolled?"scrolled":""}`}><button className="icon-button menu-button" aria-label="Open menu"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h18M3 12h18M3 17h18"/></svg></button><a className="brand" href="#overview">CLOTHLAND</a><nav className="nav-links"><a href="#shop">Shop</a><a href="#collections">Collections</a><a href="#craftsmanship">Craftsmanship</a><a href="#reviews">Reviews</a><a href="#faq">FAQ</a></nav><div className="nav-actions"><button className="icon-button" aria-label="Search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6"/><path d="M16 16l5 5"/></svg></button><button className="icon-button" aria-label="Account"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c1-5 3-7 8-7s7 2 8 7"/></svg></button><button className="icon-button cart-button" onClick={()=>setDrawer(true)} aria-label="Open cart"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h2l2.5 11h9.8l2.2-8H6"/><circle cx="9" cy="20" r="1"/><circle cx="18" cy="20" r="1"/></svg><span className="cart-count">{cart.itemCount}</span></button></div></header>
    <main>
      <HeroSequence/>
      <section className="trust-strip"><div><span><b>Free Shipping</b><small>On orders over $150</small></span></div><div><span><b>Easy Returns</b><small>Demo policy</small></span></div><div><span><b>Secure Checkout</b><small>Demo experience</small></span></div><div><span><b>Premium Quality</b><small>Portfolio collection</small></span></div></section>
      <RevealSection className="section product-section" id="featured">
        <ProductGallery reduced={reduced}/>
        <div className="product-info"><p className="eyebrow">Clothland / Collection 01</p><h2>Faux Leather Bomber Jacket</h2><div className="rating"><span>★★★★★</span> <b>4.8</b> <small>(48 reviews)</small></div><p className="price">${PRICE.toFixed(2)}</p>
          <fieldset className="option-group"><legend>Color <span>{color}</span></legend><div className="swatches">{[["Cognac","#c8864b"],["Black","#171717"],["Taupe","#8b7359"]].map(([name,hex])=><button key={name} className={`swatch ${color===name?"active":""}`} style={{"--swatch":hex}} onClick={()=>setColor(name)} aria-label={name}/>)}</div></fieldset>
          <fieldset className="option-group"><legend>Size</legend><div className="sizes">{["S","M","L","XL"].map(s=>{const variant=mockVariants.find(v=>v.color===color&&v.size===s);return <button key={s} className={size===s?"active":""} disabled={!variant?.available} onClick={()=>setSize(s)}>{s}</button>})}</div></fieldset>
          <div className="purchase-row"><div className="quantity"><button onClick={()=>setQuantity(q=>Math.max(1,q-1))}>−</button><span>{quantity}</span><button onClick={()=>setQuantity(q=>Math.min(99,q+1))}>+</button></div><motion.button className="add-cart" whileHover={{scale:1.015}} whileTap={{scale:.97}} onClick={addToCart}>Add to Cart</motion.button></div>
          <motion.button className="buy-now" whileHover={{scale:1.015}} whileTap={{scale:.97}} onClick={buyNow}>Buy Now</motion.button>
          <div className="accordions product-accordions"><details open><summary>Details</summary><p>A structured faux leather bomber with a clean silhouette.</p></details><details><summary>Materials and Care</summary><p>Faux leather shell with quilted lining. Wipe clean with a soft cloth.</p></details><details><summary>Shipping and Returns</summary><p>Demo storefront policy information.</p></details></div>
        </div>
      </RevealSection>
      <RevealSection className="section features" id="collections"><div className="section-heading"><p className="eyebrow">Construction</p><h2>Designed in every detail.</h2></div><motion.div className="feature-grid" variants={{visible:{transition:{staggerChildren:.08}}}}>{[["01","Structured Shell","Clean lines and a deliberate outer profile."],["02","Quilted Lining","A softly layered interior."],["03","Metal Zipper","Defined hardware with a considered finish."],["04","Ribbed Finish","Cuffs and hem complete the silhouette."],["05","Functional Pockets","Storage integrated into the jacket profile."]].map(([n,t,p])=><motion.article key={n} variants={{hidden:{opacity:0,y:20},visible:{opacity:1,y:0}}}><span>{n}</span><h3>{t}</h3><p>{p}</p></motion.article>)}</motion.div></RevealSection>
      <RevealSection className="section carousel-section"><div className="section-heading"><p className="eyebrow">Complete the wardrobe</p><h2>You may also like</h2></div><div className="product-carousel">{cardData.map(([n,t])=><motion.article key={t} className="product-card" whileHover={reduced?{}:{y:-8,rotateX:2,rotateY:-2,boxShadow:"0 18px 45px rgba(200,134,75,.12)"}}><div className="card-image"><img src={frameUrl(n)} alt={t} loading="lazy"/></div><p className="placeholder-label">Collection piece</p><h3>{t}</h3><p>${PRICE.toFixed(2)}</p><motion.button className="quick-add" whileHover={{scale:1.02}} whileTap={{scale:.97}} onClick={addToCart}>Quick Add</motion.button></motion.article>)}</div></RevealSection>
      <RevealSection className="section reviews" id="reviews"><div className="reviews-summary"><p className="eyebrow">Customer Reviews</p><h2>4.8 <small>/ 5</small></h2><div className="stars">★★★★★</div><p>Based on 48 demo reviews</p></div><motion.div className="review-grid">{[1,2,3].map(n=><motion.article key={n} variants={{hidden:{opacity:0,y:24},visible:{opacity:1,y:0}}}><p className="placeholder-label">VERIFIED DEMO REVIEW</p><div>★★★★★</div><h3>“Excellent construction”</h3><p>A polished silhouette and effortless fit.</p><small>Portfolio Customer · Demo verified</small></motion.article>)}</motion.div></RevealSection>
      <RevealSection className="section size-section"><div><p className="eyebrow">Sizing</p><h2>Find your fit.</h2><p className="fit-note">A clean, relaxed bomber fit.</p></div><div className="size-table-wrap"><table><thead><tr><th>Size</th><th>Chest (in)</th><th>Length (in)</th><th>Sleeve (in)</th></tr></thead><tbody>{["S","M","L","XL"].map(s=><tr key={s}><td>{s}</td><td>XX</td><td>XX</td><td>XX</td></tr>)}</tbody></table></div></RevealSection>
      <RevealSection className="section faq" id="faq"><div className="section-heading"><p className="eyebrow">Questions</p><h2>Frequently asked.</h2></div><div className="accordions faq-list">{[["Shipping","Demo shipping information."],["Returns","Demo returns information."],["Care","Wipe gently with a soft cloth."],["Sizing","Refer to the size guide above."]].map(([t,p])=><details key={t}><summary>{t}</summary><p>{p}</p></details>)}</div></RevealSection>
      <motion.section className="newsletter" {...reveal}><p className="eyebrow">The Clothland Dispatch</p><h2>Get first access.</h2><form onSubmit={e=>e.preventDefault()}><input type="email" placeholder="Email address" required/><motion.button type="submit" whileHover={{scale:1.03}} whileTap={{scale:.97}}>Subscribe</motion.button></form></motion.section>
    </main>
    <footer className="footer"><div className="footer-brand"><a className="brand" href="#overview">CLOTHLAND</a><p>Modern outerwear, presented with restraint.</p></div><div className="footer-links"><div><h3>Shop</h3><a href="#featured">Jackets</a><a href="#collections">Collections</a></div><div><h3>Help</h3><a href="#faq">Shipping</a><a href="#faq">Returns</a></div><div><h3>Company</h3><a href="#reviews">Reviews</a><a href="#faq">Contact</a></div></div><div className="footer-bottom"><p>© 2026 Clothland. All rights reserved.</p><p>Demo store. No real orders are processed.</p></div></footer>
    <CartDrawer open={drawer} onClose={()=>setDrawer(false)} cart={cart} onUpdate={updateQuantity} onRemove={removeLine} onCheckout={openCheckout}/>
    <AnimatePresence>{checkoutOpen&&<Checkout cart={cart} onClose={()=>setCheckoutOpen(false)} onPlaced={placed} onClearCart={clearCart}/>}</AnimatePresence>
  </>;
}

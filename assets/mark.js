(() => {
  'use strict';
  const stage = document.querySelector('#hero-art');
  if (!stage) return;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const pauseButton = document.querySelector('.motion-toggle');
  const layersButton = document.querySelector('.mark-layers');
  let renderer;
  let frame = 0;
  const fallback = () => {
    cancelAnimationFrame(frame);
    renderer?.dispose();
    stage.replaceChildren();
    stage.classList.add('art-fallback');
    stage.removeAttribute('tabindex');
    stage.removeAttribute('title');
    stage.setAttribute('aria-label', 'Crimson RS mark');
    pauseButton.hidden = true;
    layersButton.hidden = true;
  };
  async function init() {
    const T = window.THREE;
    if (!T?.SVGLoader) return fallback();
    const response = await fetch('assets/logo.svg');
    if (!response.ok) throw new Error('RS mark unavailable');
    const paths = new T.SVGLoader().parse(await response.text()).paths;
    const shapes = paths.flatMap(path => T.SVGLoader.createShapes(path));
    renderer = new T.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power', preserveDrawingBuffer: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    renderer.outputEncoding = T.sRGBEncoding;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1;
    renderer.setClearColor(0x101012, 0);
    stage.append(renderer.domElement);
    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(35, 1, .1, 100);
    camera.position.z = 10;
    const studio = new T.Scene();
    studio.background = new T.Color(0x323039);
    const panelGeometry = new T.PlaneGeometry(1, 1);
    const materials = [];
    const panel = (color, position, scale) => {
      const material = new T.MeshBasicMaterial({ color, side:T.DoubleSide });
      materials.push(material);
      const mesh = new T.Mesh(panelGeometry, material);
      mesh.position.set(...position);mesh.scale.set(...scale,1);mesh.lookAt(0,0,0);studio.add(mesh);
    };
    panel(0xffffff,[-3,5,4],[5,7]);
    panel(0xffc1cc,[5,1,3],[3,8]);
    panel(0x9eb6c4,[-5,-1,2],[3,7]);
    panel(0x08080b,[0,-4,4],[7,3]);
    const pmrem = new T.PMREMGenerator(renderer);
    const environment = pmrem.fromScene(studio,.02);
    scene.environment = environment.texture;
    pmrem.dispose();panelGeometry.dispose();materials.forEach(m=>m.dispose());
    scene.add(new T.HemisphereLight(0xf5efff,0x32252e,.85));
    const key = new T.DirectionalLight(0xffeef2,2);key.position.set(-4,5,5);scene.add(key);
    const rim = new T.DirectionalLight(0xff3155,2);rim.position.set(4,1,2);scene.add(rim);
    const mark = new T.Group();scene.add(mark);
    // The exact supplied RS silhouette is extruded into three separable metal layers.
    const geometry = new T.ExtrudeGeometry(shapes,{depth:35,bevelEnabled:true,bevelThickness:5,bevelSize:4,bevelSegments:3,steps:1,curveSegments:16});
    geometry.translate(-419.5,-289,-17.5);geometry.scale(1/200,1/200,1/200);
    const face = new T.MeshPhysicalMaterial({color:0xb5193e,metalness:.72,roughness:.27,clearcoat:1,clearcoatRoughness:.18,envMapIntensity:1.2});
    const edge = new T.MeshPhysicalMaterial({color:0x641329,metalness:.9,roughness:.22,clearcoat:1});
    const silver = new T.MeshStandardMaterial({color:0x9f8f9a,metalness:.94,roughness:.23});
    const layers = [new T.Mesh(geometry,[face,edge]),new T.Mesh(geometry,silver),new T.Mesh(geometry,[face,edge])];
    layers.forEach((mesh,i)=>{mesh.scale.y=-1;mesh.position.z=-i*.21;mark.add(mesh);});
    let paused = motion.matches;
    let separated = false;
    let separation = 0;
    let visible = true;
    let time = 0;
    let last = 0;
    let dragging = false;
    let width = 1,height = 1;
    let pointerX = 0,pointerY = 0;
    const target = {x:-.13,y:-.38};
    const rotation = {...target};
    const controls = () => {
      pauseButton.hidden = false;layersButton.hidden = false;
      const label = paused ? 'Play animation' : 'Pause animation';
      pauseButton.setAttribute('aria-label',label);pauseButton.title=label;pauseButton.setAttribute('aria-pressed',String(paused));
      pauseButton.innerHTML=`<i data-lucide="${paused?'play':'pause'}" aria-hidden="true"></i>`;
      layersButton.setAttribute('aria-pressed',String(separated));
      const layersLabel=separated?'Assemble the RS mark':'Separate the RS layers';
      layersButton.setAttribute('aria-label',layersLabel);layersButton.title=layersLabel;
      window.lucide?.createIcons();
    };
    const draw = delta => {
      const smoothing = motion.matches ? 1 : 1-Math.exp(-delta*9);
      rotation.x+=(target.x-rotation.x)*smoothing;rotation.y+=(target.y-rotation.y)*smoothing;
      separation+=((separated?1:0)-separation)*smoothing;
      mark.rotation.set(rotation.x,rotation.y+Math.sin(time*.35)*.09,.035);
      layers.forEach((mesh,i)=>{mesh.position.z=-i*(.21+separation*.58);mesh.position.x=-i*separation*.12;});
      renderer.render(scene,camera);
    };
    const animate = now => {
      frame=0;
      if(!visible||document.hidden)return;
      const delta=Math.min((now-last)/1000||.016,.04);last=now;
      if(!paused)time+=delta;
      draw(delta);
      const unsettled=Math.abs(separation-(separated?1:0))>.001||Math.abs(rotation.x-target.x)>.001||Math.abs(rotation.y-target.y)>.001;
      if(!paused||unsettled)frame=requestAnimationFrame(animate);
    };
    const wake = () => {if(!frame&&visible&&!document.hidden){last=performance.now();frame=requestAnimationFrame(animate);}};
    const resize = () => {
      width=stage.clientWidth;height=stage.clientHeight;
      camera.aspect=width/height;camera.updateProjectionMatrix();renderer.setSize(width,height);
      const worldHeight=2*Math.tan(T.MathUtils.degToRad(camera.fov/2))*camera.position.z;
      const mobile=width<=620;
      const size=mobile?Math.min(width*.64,height*.39,255):Math.min(width*.39,500);
      mark.scale.setScalar(size/height*worldHeight/4.2);
      mark.position.set(worldHeight*camera.aspect*(mobile?.03:.247),worldHeight*(mobile?-.275:.035),0);
      draw(1);wake();
    };
    pauseButton.addEventListener('click',()=>{paused=!paused;controls();wake();});
    layersButton.addEventListener('click',()=>{separated=!separated;controls();wake();});
    motion.addEventListener('change',event=>{paused=event.matches;controls();wake();});
    stage.addEventListener('pointerdown',event=>{dragging=true;pointerX=event.clientX;pointerY=event.clientY;stage.setPointerCapture(event.pointerId);});
    stage.addEventListener('pointermove',event=>{
      if(dragging){target.y+=(event.clientX-pointerX)*.007;target.x+=(event.clientY-pointerY)*.004;pointerX=event.clientX;pointerY=event.clientY;}
      else if(event.pointerType==='mouse'&&!motion.matches){target.y=-.38+(event.clientX/width-.5)*.3;target.x=-.13+(event.clientY/height-.5)*.16;}
      target.x=T.MathUtils.clamp(target.x,-.65,.65);target.y=T.MathUtils.clamp(target.y,-1.1,1.1);wake();
    });
    stage.addEventListener('pointerup',()=>{dragging=false;});stage.addEventListener('pointercancel',()=>{dragging=false;});
    stage.addEventListener('keydown',event=>{
      if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key))return;
      event.preventDefault();target.y+=event.key==='ArrowLeft'?-.14:event.key==='ArrowRight'?.14:0;target.x+=event.key==='ArrowUp'?-.1:event.key==='ArrowDown'?.1:0;wake();
    });
    document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelAnimationFrame(frame);frame=0;}else wake();});
    new ResizeObserver(resize).observe(stage);
    new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;if(visible)wake();else{cancelAnimationFrame(frame);frame=0;}},{rootMargin:'30px'}).observe(stage);
    renderer.domElement.addEventListener('webglcontextlost',event=>{event.preventDefault();fallback();});
    controls();resize();
  }
  init().catch(fallback);
})();

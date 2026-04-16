document.addEventListener('DOMContentLoaded', () => {
    const container = document.getElementById('canvas-container');
    if (!container) return; 

    const loading = document.getElementById('loading');
    const labelsContainer = document.getElementById('floating-labels-container');
    
    // UI Elements
    const qbForm = document.getElementById('quick-book-form');
    const qbVehicle = document.getElementById('qb-vehicle');
    const qbDuration = document.getElementById('qb-duration');
    const qbTotal = document.getElementById('qb-total');
    const selectedSpotIdSpan = document.getElementById('selected-spot-id');
    
    // --- Scene Setup ---
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0a0d14'); // Darker asphalt night
    scene.fog = new THREE.FogExp2('#0a0d14', 0.015);

    // --- Camera Setup ---
    const camera = new THREE.PerspectiveCamera(45, container.clientWidth / container.clientHeight, 0.1, 1000);
    camera.position.set(25, 30, 45); // Pull back a bit to see the whole lot

    // --- Renderer Setup ---
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    // --- Controls ---
    const controls = new THREE.OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.maxPolarAngle = Math.PI / 2.1;
    controls.minDistance = 10;
    controls.maxDistance = 120;
    
    let isAnimatingIntro = true;
    controls.enabled = false;

    // --- Lighting ---
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.7);
    scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0xffffff, 0.9);
    dirLight.position.set(-20, 50, 30);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 2048;
    dirLight.shadow.mapSize.height = 2048;
    dirLight.shadow.camera.near = 0.5;
    dirLight.shadow.camera.far = 150;
    dirLight.shadow.camera.left = -40;
    dirLight.shadow.camera.right = 40;
    dirLight.shadow.camera.top = 40;
    dirLight.shadow.camera.bottom = -40;
    scene.add(dirLight);

    // Parking lot street lights (Point lights)
    const streetLight1 = new THREE.PointLight(0xffddaa, 1.2, 60);
    streetLight1.position.set(0, 15, 0);
    scene.add(streetLight1);
    
    const streetLight2 = new THREE.PointLight(0xffddaa, 0.8, 60);
    streetLight2.position.set(0, 15, -30);
    scene.add(streetLight2);

    // --- Materials & Textures ---
    // Realistic asphalt
    const asphaltMat = new THREE.MeshStandardMaterial({ color: 0x11131a, roughness: 0.9, metalness: 0.1 });
    // Concrete curbs
    const concreteMat = new THREE.MeshStandardMaterial({ color: 0x2a2d34, roughness: 0.8, metalness: 0.1 });
    // Painted line
    const paintWhiteMat = new THREE.MeshBasicMaterial({ color: 0xdddddd });
    const paintYellowMat = new THREE.MeshBasicMaterial({ color: 0xffcc00 });
    
    // Interactive spots
    const spotAvailableMat = new THREE.MeshBasicMaterial({ color: 0x00ff88, transparent: true, opacity: 0.15 });
    const spotOccupiedMat = new THREE.MeshBasicMaterial({ color: 0xff4757, transparent: true, opacity: 0.05 });
    const spotHoverMat = new THREE.MeshBasicMaterial({ color: 0x00f0ff, transparent: true, opacity: 0.3 }); 

    const carBodyMatSedan = new THREE.MeshStandardMaterial({ color: 0x00f0ff, roughness: 0.3, metalness: 0.8 }); 
    const carBodyMatSUV = new THREE.MeshStandardMaterial({ color: 0x8a2be2, roughness: 0.4, metalness: 0.6 });
    const carBodyMatEV = new THREE.MeshStandardMaterial({ color: 0x00ff88, roughness: 0.1, metalness: 0.9 });
    
    const carWindowMat = new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 0.1, metalness: 0.9 });
    const carWheelMat = new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.9, metalness: 0.1 });

    // --- Structural Construction ---
    // 1. Ground Asphalt
    const groundGeo = new THREE.PlaneGeometry(120, 120);
    const ground = new THREE.Mesh(groundGeo, asphaltMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    // Helper function for painting lines
    function paintLine(x, z, w, l, colorMat) {
        const lineGeo = new THREE.PlaneGeometry(w, l);
        const line = new THREE.Mesh(lineGeo, colorMat);
        line.rotation.x = -Math.PI / 2;
        line.position.set(x, 0.02, z); // Slightly above ground
        scene.add(line);
    }

    // Spot dimensions
    const spotW = 3;
    const spotL = 5.5;
    const spotH = 0.2; // Box height for hit detection
    
    const clickableSpots = [];
    const htmlOverlays = []; // For 3D-to-2D projection mapping (Labels, Spots)

    // Lane configuration
    const lanes = [
        { id: 'Lane A', offsetZ: 20 },
        { id: 'Lane B', offsetZ: 0 },
        { id: 'Lane C', offsetZ: -20 }
    ];

    let spotCounter = 1;

    lanes.forEach(lane => {
        // --- Concrete Medians / Curbs between rows ---
        const curbGeo = new THREE.BoxGeometry(40, 0.5, 3);
        const curb = new THREE.Mesh(curbGeo, concreteMat);
        curb.position.set(0, 0.25, lane.offsetZ);
        curb.castShadow = true;
        curb.receiveShadow = true;
        scene.add(curb);
        
        // Add Lane Label Projection
        const laneEl = document.createElement('div');
        laneEl.className = 'lane-label';
        laneEl.innerHTML = `${lane.id}<span>HOTEL VIP SECTOR</span>`;
        labelsContainer.appendChild(laneEl);
        htmlOverlays.push({ element: laneEl, pos3D: new THREE.Vector3(-25, 3, lane.offsetZ) });

        // Paint center dividing line down the drive aisle (drive aisle is offset between medians)
        for(let i=0; i<8; i++) {
            paintLine((i*5)-18, lane.offsetZ - 10, 2, 0.2, paintYellowMat); // dashed yellow line
        }

        // Build parking spots on both sides of the median
        for (let side = -1; side <= 1; side += 2) { 
            for (let c = 0; c < 12; c++) {
                const xPos = (c * 3.2) - 17.5;
                const zPos = lane.offsetZ + (side * (spotL/2 + 1.5)); 

                paintLine(xPos + 1.6, zPos, 0.1, spotL, paintWhiteMat);

                const isOccupied = Math.random() > 0.4;
                const spotId = `${lane.id.charAt(5)}${spotCounter++}`; 

                const interactGeo = new THREE.BoxGeometry(spotW, spotH, spotL);
                const spotMesh = new THREE.Mesh(interactGeo, isOccupied ? spotOccupiedMat : spotAvailableMat);
                spotMesh.position.set(xPos, spotH/2, zPos);
                spotMesh.userData = { id: spotId, isAvailable: !isOccupied };
                scene.add(spotMesh);
                clickableSpots.push(spotMesh);

                // Add Spot ID graphic (floating label projected on ground)
                const spotTitleEl = document.createElement('div');
                spotTitleEl.className = 'spot-label';
                spotTitleEl.innerText = spotId;
                labelsContainer.appendChild(spotTitleEl);
                htmlOverlays.push({ element: spotTitleEl, pos3D: new THREE.Vector3(xPos, 0.1, zPos + (side * 2)) });

                if (isOccupied) {
                    const carType = Math.random() > 0.6 ? 'SUV' : (Math.random() > 0.5 ? 'EV' : 'Sedan');
                    const car = createCar(carType);
                    car.rotation.y = side === 1 ? 0 : Math.PI;
                    car.position.set(xPos, 0, zPos);
                    scene.add(car);
                }
            }
        }
    });

    // --- Car Generator ---
    function createCar(type) {
        const car = new THREE.Group();
        let mat = carBodyMatSedan;
        let scale = 1;
        let glowColor = 0x00f0ff;

        if (type === 'SUV') {
            mat = carBodyMatSUV;
            scale = 1.15;
            glowColor = 0x8a2be2;
        } else if (type === 'EV') {
            mat = carBodyMatEV;
            glowColor = 0x00ff88;
        }
        
        const chassisGeo = new THREE.BoxGeometry(2.4, 0.7, 4.8);
        const chassis = new THREE.Mesh(chassisGeo, mat);
        chassis.position.y = 0.5;
        chassis.castShadow = true;
        car.add(chassis);

        const cabinGeo = new THREE.BoxGeometry(2.2, 0.6, 2.8);
        const cabin = new THREE.Mesh(cabinGeo, carWindowMat);
        cabin.position.set(0, 1.15, -0.2);
        if(type === 'SUV') cabin.scale.set(1, 1.2, 1.2);
        cabin.castShadow = true;
        car.add(cabin);
        
        const wheelGeo = new THREE.BoxGeometry(0.4, 0.6, 0.6);
        const positions = [ [-1.3, 0.3, 1.5], [1.3, 0.3, 1.5], [-1.3, 0.3, -1.5], [1.3, 0.3, -1.5] ];
        positions.forEach(pos => {
            const wheel = new THREE.Mesh(wheelGeo, carWheelMat);
            wheel.position.set(pos[0], pos[1], pos[2]);
            if(type === 'SUV') wheel.scale.set(1.1, 1.1, 1.1);
            car.add(wheel);
        });

        // Underglow
        const glowGeo = new THREE.PlaneGeometry(2.5, 5);
        const glowMat = new THREE.MeshBasicMaterial({ color: glowColor, transparent: true, opacity: 0.3 });
        const glow = new THREE.Mesh(glowGeo, glowMat);
        glow.rotation.x = -Math.PI / 2;
        glow.position.y = 0.1;
        car.add(glow);

        car.scale.set(scale, scale, scale);
        return car;
    }


    // Hide loader
    setTimeout(() => {
        if(loading) loading.style.opacity = '0';
        setTimeout(() => { if(loading) loading.style.display = 'none'; }, 500);
    }, 1500);

    // --- Raycasting & Interaction ---
    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();
    let hoveredSpot = null;
    let selectedSpot = null;

    container.addEventListener('mousemove', (event) => {
        if(isAnimatingIntro) return;
        const rect = container.getBoundingClientRect();
        mouse.x = ((event.clientX - rect.left) / container.clientWidth) * 2 - 1;
        mouse.y = -((event.clientY - rect.top) / container.clientHeight) * 2 + 1;

        raycaster.setFromCamera(mouse, camera);
        const intersects = raycaster.intersectObjects(clickableSpots);

        if (intersects.length > 0) {
            const object = intersects[0].object;
            if (object.userData.isAvailable) {
                container.style.cursor = 'pointer';
                if (hoveredSpot !== object && object !== selectedSpot) {
                    if(hoveredSpot && hoveredSpot !== selectedSpot) hoveredSpot.material = spotAvailableMat;
                    hoveredSpot = object;
                    hoveredSpot.material = spotHoverMat;
                }
            } else {
                container.style.cursor = 'grab';
                if(hoveredSpot && hoveredSpot !== selectedSpot) hoveredSpot.material = spotAvailableMat;
                hoveredSpot = null;
            }
        } else {
            container.style.cursor = 'grab';
            if(hoveredSpot && hoveredSpot !== selectedSpot) hoveredSpot.material = spotAvailableMat;
            hoveredSpot = null;
        }
    });

    container.addEventListener('mousedown', () => container.style.cursor = 'grabbing');
    container.addEventListener('mouseup', () => container.style.cursor = hoveredSpot ? 'pointer' : 'grab');

    container.addEventListener('click', () => {
        if (hoveredSpot) {
            if (selectedSpot) selectedSpot.material = spotAvailableMat;
            selectedSpot = hoveredSpot;
            selectedSpot.material = spotHoverMat;

            openBookingPanel(selectedSpot.userData.id);
        }
    });

    // --- Booking Logic ---
    function openBookingPanel(spotId) {
        selectedSpotIdSpan.innerText = `(Spot ${spotId} Locked)`;
        updateEstimate();
        // Scroll smoothly to reservations form
        document.getElementById('booking-section').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    const baseRate = 4.50;
    function updateEstimate() {
        const hours = parseInt(qbDuration.value) || 1;
        let surcharge = 0;
        if (qbVehicle.value === 'SUV') surcharge = 2.0;
        else if (qbVehicle.value === 'EV') surcharge = 5.0;
        qbTotal.innerText = `$${((hours * baseRate) + surcharge).toFixed(2)}`;
    }

    qbVehicle.addEventListener('change', updateEstimate);
    qbDuration.addEventListener('input', updateEstimate);

    qbForm.addEventListener('submit', (e) => {
        e.preventDefault();
        if(!selectedSpot) return;

        const vehicleType = qbVehicle.value;
        const hours = qbDuration.value;
        
        selectedSpot.userData.isAvailable = false;
        selectedSpot.material = spotOccupiedMat;

        const car = createCar(vehicleType);
        car.rotation.y = selectedSpot.position.z > 0 ? Math.PI : 0; 
        car.position.set(selectedSpot.position.x, 10, selectedSpot.position.z);
        scene.add(car);

        // Drop animation
        const dropInterval = setInterval(() => {
            car.position.y -= 0.5;
            if (car.position.y <= 0) {
                car.position.y = 0;
                clearInterval(dropInterval);
            }
        }, 16);

        const el = document.createElement('div');
        el.className = 'floating-label';
        el.innerText = `Booked ${hours}H`;
        labelsContainer.appendChild(el);

        htmlOverlays.push({
            element: el,
            pos3D: new THREE.Vector3(selectedSpot.position.x, 3.5, selectedSpot.position.z)
        });

        // Scroll back up to the map so they can see the car drop in
        document.querySelector('.dashboard-container').scrollIntoView({ behavior: 'smooth' });
        
        selectedSpot = null;
        selectedSpotIdSpan.innerText = "";
    });


    // --- Animation Loop ---
    const clock = new THREE.Clock();

    function animate() {
        requestAnimationFrame(animate);
        
        if (isAnimatingIntro) {
            const time = clock.getElapsedTime();
            if (time < 3) {
                camera.position.x = Math.sin(time) * 35;
                camera.position.z = Math.cos(time) * 35;
                camera.position.y = 35 - (time * 4);
                camera.lookAt(0, 0, 0);
            } else {
                isAnimatingIntro = false;
                controls.enabled = true;
            }
        } else {
            controls.update();

            // Update HTML Overlays 3D Projection
            htmlOverlays.forEach(overlay => {
                const vector = overlay.pos3D.clone();
                vector.project(camera); 

                const x = (vector.x * .5 + .5) * container.clientWidth;
                const y = (-(vector.y * .5) + .5) * container.clientHeight;

                if (vector.z > 1) {
                    overlay.element.style.opacity = '0';
                } else {
                    overlay.element.style.opacity = '1';
                    overlay.element.style.left = `${x}px`;
                    overlay.element.style.top = `${y}px`;
                }
            });
        }

        renderer.render(scene, camera);
    }
    
    animate();

    window.addEventListener('resize', () => {
        if(!container) return;
        camera.aspect = container.clientWidth / container.clientHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(container.clientWidth, container.clientHeight);
    });
});

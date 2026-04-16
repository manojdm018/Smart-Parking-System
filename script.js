// --- Smart Parking System Interactions ---

document.addEventListener('DOMContentLoaded', () => {
    
    // Simulate live data changes in dashboard
    const liveSpotsElement = document.getElementById('live-spots');
    
    if (liveSpotsElement) {
        setInterval(() => {
            // Randomly fluctuate available spots between 400 and 450
            let currentSpots = parseInt(liveSpotsElement.innerText);
            
            // Random change between -2 and +3
            let change = Math.floor(Math.random() * 6) - 2;
            let newSpots = currentSpots + change;
            
            // Keep within bounds
            if (newSpots < 400) newSpots = 405;
            if (newSpots > 450) newSpots = 445;
            
            // Update the live spot number text
            liveSpotsElement.innerText = newSpots;
            
            // Add a subtle brief flash effect to indicate update
            liveSpotsElement.style.color = '#00FF88';
            setTimeout(() => {
                liveSpotsElement.style.color = '';
            }, 300);
            
            // Randomly toggle a spot in the coded dashboard UI to simulate real-time activity
            const dynamicSpot = document.getElementById('spot-a4');
            if (dynamicSpot) {
                if (Math.random() > 0.5) {
                    dynamicSpot.className = 'parking-spot occupied';
                    dynamicSpot.innerHTML = '<i class="ph-fill ph-car-profile text-cyan"></i><span>A4</span>';
                } else {
                    dynamicSpot.className = 'parking-spot available';
                    dynamicSpot.innerHTML = '<span>A4</span>';
                }
            }
            
        }, 3500); // Update every 3.5 seconds
    }
    
    // Mobile menu toggle (simple alert for demo purposes)
    const mobileToggle = document.getElementById('mobile-toggle');
    if(mobileToggle){
        mobileToggle.addEventListener('click', () => {
            alert('Mobile menu navigation toggled. In a full build, this opens a side drawer.');
        });
    }

    // Add scroll effect to navbar to add blur background
    const navbar = document.querySelector('.navbar');
    window.addEventListener('scroll', () => {
        if (window.scrollY > 50) {
            navbar.style.background = 'rgba(7, 9, 14, 0.8)';
            navbar.style.borderBottom = '1px solid rgba(255, 255, 255, 0.1)';
        } else {
            navbar.style.background = 'rgba(7, 9, 14, 0.5)';
            navbar.style.borderBottom = '1px solid rgba(255, 255, 255, 0.08)';
        }
    });

    // Scroll Reveal Animation
    const revealElements = document.querySelectorAll('.reveal');
    
    const revealObserver = new IntersectionObserver((entries, observer) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('active');
                observer.unobserve(entry.target); // Stop observing once revealed
            }
        });
    }, {
        threshold: 0.1, // Trigger when 10% of element is visible
        rootMargin: "0px 0px -50px 0px"
    });

    revealElements.forEach(el => revealObserver.observe(el));
});

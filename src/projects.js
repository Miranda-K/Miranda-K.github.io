// Project write-ups shown in the side panel when you click an object in the workshop.
// `anchor` links to the full section further down the page.
export const PROJECTS = {
  me: {
    title: "Hi, I'm Miranda",
    org: 'Mechatronics Engineering (Co-op) · University of Waterloo',
    meta: 'Class of 2031 · Looking for a Summer 2027 co-op',
    blurb: "I like automating mechanical things, and I learn fastest by building them. Most of my projects started with me not knowing the tool yet. That has never been a reason to wait.",
    points: [
      'Design teams: Midnight Sun Solar Car (dynamics) and WATurbine (yaw mechanism).',
      "President's Scholarship of Distinction, RealNetworks Women in Tech Scholarship and the Governor General's Medal.",
      'Click anything else in the room to see what I built.',
    ],
    anchor: '#about',
    link: { href: 'mailto:m26kong@uwaterloo.ca', label: 'Email me' },
  },
  'midnight-sun': {
    title: 'Parking brake mount',
    org: 'Midnight Sun Solar Car',
    meta: 'Dynamics Member · Fall 2026 · SolidWorks, 3D printing',
    blurb: "MSXVI's parking brake barely held the required 10% of the car's weight. We traced it to the lever mount slipping along a single chassis bar.",
    points: [
      'Evaluated 4 failure modes on the actuation side to find the root cause.',
      'Co-designed a drop-in 3D-printed mount that uses the seat rib as a hard stop, constraining all 6 degrees of freedom.',
      'No permanent changes to the chassis; presented at the team design review.',
    ],
    anchor: '#midnight-sun',
  },
  waturbine: {
    title: 'Yaw stack redesign',
    org: 'WATurbine',
    meta: 'Structural Member, Yaw Mechanism · Fall 2026 to present · SolidWorks FEA',
    blurb: 'Bolts in the yaw stack kept shaking loose. Load-path tracing showed the through-bolts were carrying shear across five stacked interfaces.',
    points: [
      'Led a team of 3: match-drilled steel dowel pins now carry the shear, so the bolts only clamp.',
      'Widened the pillow block and added a yaw stopping plate, reusing the existing gear and bearing.',
      'Taught myself modal and harmonic FEA to hunt the resonance at 200 to 300 RPM. Results coming soon.',
    ],
    anchor: '#waturbine',
  },
  'wakeup-arm': {
    title: 'Wake-Up Arm',
    org: 'MTE 100 / MTE 121 design project',
    meta: 'Group of 4 · Fall 2026 · C++, 3D printing, laser cutting',
    blurb: "A silent alarm for Deaf and hard-of-hearing sleepers. It scans for your head, reaches over and nudges you until you win a short game to prove you're awake.",
    points: [
      'Printed turntable inside a 112T gear (about 9.33:1) for base yaw.',
      'Self-locking 48:1 worm drive holds the elbow with the motor off.',
      'Timeouts and current-based jam detection on every move. I wrote the wake-check game.',
    ],
    anchor: '#wakeup-arm',
    link: { href: 'https://github.com/Miranda-K/vex-robot-project', label: 'Code on GitHub' },
  },
  bridgenow: {
    title: 'BridgeNow',
    org: 'CMI Tech · Software Development Intern',
    meta: 'Summer 2026 · Python, MQTT, LoRaWAN, Docker',
    blurb: 'That sensor on the wall is live: it ventilates above 1000 ppm CO₂ and stops below 800, just like the real system I built.',
    points: [
      'Python MQTT bridge streaming LoRaWAN sensor data into ThingsBoard, removing a 5-sensor limit.',
      'Closed the loop with downlink RPC to real thermostats for automatic ventilation.',
      'Containerized a 5-service Docker stack with health checks and idempotent provisioning.',
    ],
    anchor: '#experience',
    link: { href: 'https://github.com/Miranda-K/milesight-thingsboard-bridge', label: 'Code on GitHub' },
  },
  pinn: {
    title: 'MagNet field mapping',
    org: 'Personal project',
    meta: 'Nov 2026 to present · Python, NumPy, pytest, Hall sensors',
    blurb: "A physics-informed neural network that maps a coil's magnetic field from sparse Hall-sensor readings, inspired by fusion research.",
    points: [
      'Biot-Savart simulator validated by unit tests.',
      'Planned XY gantry for active sampling.',
    ],
    anchor: '#builds',
    link: { href: 'https://github.com/Miranda-K/pinn-field-mapping', label: 'Code on GitHub' },
  },
  ripple: {
    title: 'Ripple',
    org: 'Waterloo Women in Engineering Hackathon',
    meta: 'Nov 2026 · TypeScript, React · Best UX & Design Award',
    blurb: 'Decision support for long-term care. It flags drift from each resident\'s baseline and patterns across residents as explainable hypotheses.',
    points: [
      'Combines observations, meals, activities and care notes.',
      'Built for the PointClickCare healthcare track; our team won Best User Experience & Design.',
    ],
    anchor: '#builds',
    link: { href: 'https://github.com/Miranda-K/Ripple', label: 'Code on GitHub' },
  },
  vex: {
    title: 'Team 16868C Checkmate',
    org: 'VEX Robotics',
    meta: 'Builder, programmer, Head of School Robotics Club · 2022 to 2026',
    blurb: 'Four seasons of designing, building and programming competition robots.',
    points: [
      'Design Award winner and VEX Worlds quarterfinalist.',
      'Iterated drivetrain, pneumatic and intake subsystems in SolidWorks.',
      'Led a 60+ member club across 6 VEX and FTC teams.',
    ],
    anchor: '#builds',
  },
  greenhouse: {
    title: 'Smart Greenhouse',
    org: 'Personal project',
    meta: 'Jan 2026 · Raspberry Pi, Python, KiCad',
    blurb: 'A greenhouse that runs itself from live sensor readings.',
    points: [
      'Servo-actuated vents, pump-fed irrigation and UV grow lights.',
      'Custom KiCad PCB for the sensors and actuators.',
    ],
    anchor: '#builds',
  },
  rocketry: {
    title: 'Rocketry avionics',
    org: 'Rocketry Club · Electronics and Controls',
    meta: 'Nov 2025 to Jun 2026 · Arduino, sensors',
    blurb: 'Competed at Launch Canada as one of the few high school teams.',
    points: ['Compared 5 accelerometers across 12+ Arduino bench tests.'],
    anchor: '#builds',
  },
  roboroute: {
    title: 'RoboRoute',
    org: 'Hospital wayfinding robot',
    meta: 'Jun 2025 · Java, Swing, A*',
    blurb: 'The map on the wall is running A* right now. RoboRoute guides people through a hospital and reroutes when the destination changes.',
    points: ['Led a team of 3 and wrote the A* pathfinding engine.', 'Animated Swing GUI with room search.'],
    anchor: '#builds',
    link: { href: 'https://github.com/Miranda-K/RoboRoute', label: 'Code on GitHub' },
  },
};

export const TOUR = ['midnight-sun', 'waturbine', 'wakeup-arm', 'bridgenow', 'pinn', 'vex', 'ripple', 'greenhouse', 'rocketry', 'roboroute'];

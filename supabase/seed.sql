-- =============================================================================
-- LABSHARE - IDEMPOTENT SAMPLE SEED DATA
-- Safe to run multiple times without inserting duplicate records.
-- Run AFTER supabase/schema.sql in Supabase SQL Editor.
-- =============================================================================

INSERT INTO public.departments (name, code, building, description) VALUES
  ('Computer Science', 'CSE', 'Block A - Turing Wing', 'Computing systems, embedded workstations, and AI hardware'),
  ('Electronics', 'ECE', 'Block B - Shannon Wing', 'Signal analysis, RF, VLSI, and embedded microcontroller labs'),
  ('Electrical', 'EEE', 'Block C - Faraday Wing', 'Power electronics, machines, and high-precision measurement labs'),
  ('Mechanical', 'ME', 'Block D - Newton Wing', 'CAD/CAM, additive manufacturing, and precision metrology labs'),
  ('Civil', 'CE', 'Block E - Visvesvaraya Wing', 'Surveying, structural testing, and material characterization labs'),
  ('Physics', 'PHY', 'Science Block - Raman Floor', 'Optics, photonics, laser interferometry, and instrumentation'),
  ('Chemistry', 'CHEM', 'Science Block - Curie Floor', 'Analytical chemistry, spectroscopy, and separation laboratories'),
  ('Biology', 'BIO', 'Life Sciences Wing', 'Microbiology, cell imaging, and molecular biotechnology labs')
ON CONFLICT (name) DO NOTHING;

INSERT INTO public.equipment (
  equipment_code, name, category, department, description, borrowing_instructions,
  location, image_url, total_quantity, available_quantity, status, specifications
) VALUES
  (
    'LAB-ELC-001',
    'Digital Multimeter',
    'Measurement & Testing',
    'Electrical',
    'True-RMS autoranging digital multimeter with high-contrast backlit LCD, capacitance, frequency, and temperature probe support for circuit diagnostics.',
    'Verify fuse continuity before measuring current. Always disconnect test leads before switching measurement ranges and return with both red/black probes.',
    'Block C, Room 204 - Power & Measurements Lab',
    '/images/multimeter.svg',
    6, 6, 'available',
    '{"model":"Fluke 179 True-RMS","accuracy":"0.09% DC","maxVoltage":"1000V AC/DC","counts":"6000"}'::jsonb
  ),
  (
    'LAB-ECE-002',
    'Oscilloscope',
    'Signal Analysis',
    'Electronics',
    'Dual-channel 100 MHz digital storage oscilloscope with 1 GSa/s real-time sampling, FFT spectrum analysis, and USB waveform capture.',
    'Use 10x probe attenuation for high-voltage signals. Do not exceed 300V RMS input rating. Store probes neatly inside the protective pouch after use.',
    'Block B, Room 108 - Analog & Signal Lab',
    '/images/oscilloscope.svg',
    4, 4, 'available',
    '{"bandwidth":"100 MHz","channels":"2","sampleRate":"1 GSa/s","display":"7-inch WVGA"}'::jsonb
  ),
  (
    'LAB-ECE-003',
    'Function Generator',
    'Signal Generation',
    'Electronics',
    '25 MHz dual-channel arbitrary waveform and function generator producing sine, square, ramp, pulse, and noise signals with frequency counter.',
    'Avoid short-circuiting the BNC output terminals. Check output impedance setting (50 Ohm vs High-Z) before connecting to sensitive circuits.',
    'Block B, Room 108 - Analog & Signal Lab',
    '/images/function-generator.svg',
    4, 4, 'available',
    '{"maxFrequency":"25 MHz","waveforms":"Sine, Square, Ramp, Arb","channels":"2","amplitude":"1 mVpp - 10 Vpp"}'::jsonb
  ),
  (
    'LAB-BIO-004',
    'Microscope',
    'Optical & Imaging',
    'Biology',
    'Trinocular compound light microscope with 40x to 1000x oil-immersion plan achromatic objectives, mechanical stage, and LED illumination.',
    'Carry using both the arm and base. Clean the 100x oil-immersion objective with lens paper immediately after viewing, and cover with the dust hood.',
    'Life Sciences Wing, Room 102 - Cell Biology Lab',
    '/images/microscope.svg',
    5, 5, 'available',
    '{"magnification":"40x - 1000x","head":"Trinocular 360°","illumination":"Koehler LED","stage":"Double-layer mechanical"}'::jsonb
  ),
  (
    'LAB-CHM-005',
    'Centrifuge',
    'Sample Preparation',
    'Chemistry',
    'Digital benchtop high-speed laboratory centrifuge with 12-place rotor, imbalance detection, electronic lid lock, and programmable RPM timer.',
    'Always balance sample tubes symmetrically by mass across opposite rotor slots. Never open the lid before the rotor comes to a complete stop.',
    'Science Block, Room 305 - Analytical Chemistry Lab',
    '/images/centrifuge.svg',
    2, 2, 'available',
    '{"maxSpeed":"15000 RPM","maxRCF":"21380 x g","capacity":"12 x 2mL","timer":"1 - 99 min"}'::jsonb
  ),
  (
    'LAB-ECE-006',
    'Arduino Kit',
    'Microcontrollers & IoT',
    'Electronics',
    'Complete rapid prototyping kit including Arduino Uno R3, 830-point breadboard, ultrasonic/DHT22 sensors, servo motor, OLED display, and jumper cables.',
    'Disconnect USB power before rewiring sensors. Count all modules and jumper wires against the kit checklist prior to returning.',
    'Block B, Room 212 - Embedded & IoT Innovation Lab',
    '/images/arduino-kit.svg',
    10, 10, 'available',
    '{"mcu":"ATmega328P","sensors":"Ultrasonic, Temp/Humidity, IR","extras":"Servo, LCD, Breadboard","interface":"USB-B"}'::jsonb
  ),
  (
    'LAB-CSE-007',
    'Laptop',
    'Computing & Simulation',
    'Computer Science',
    'High-performance engineering workstation laptop pre-configured with MATLAB, Docker, Python ML stack, and Linux dual-boot for project demos.',
    'Back up personal project files to cloud/Git before returning. Return with the official power adapter and protective sleeve.',
    'Block A, Room 301 - Systems & AI Research Lab',
    '/images/laptop.svg',
    5, 5, 'available',
    '{"processor":"Intel Core i7 13th Gen","ram":"32 GB DDR5","storage":"1 TB NVMe SSD","gpu":"RTX 4060 8GB"}'::jsonb
  ),
  (
    'LAB-MEC-008',
    '3D Printer',
    'Fabrication & Prototyping',
    'Mechanical',
    'Enclosed FDM 3D printer with auto-bed leveling, heated PEI build plate, and filament runout detection for rapid functional mechanical prototypes.',
    'Use only approved PLA/PETG filaments. Allow the heated bed to cool below 40°C before removing prints, and clean nozzle residue.',
    'Block D, Room 115 - Additive Manufacturing Studio',
    '/images/3d-printer.svg',
    2, 2, 'available',
    '{"buildVolume":"250 x 250 x 250 mm","layerResolution":"0.05 - 0.3 mm","filaments":"PLA, PETG, ABS","nozzle":"0.4 mm Hardened"}'::jsonb
  ),
  (
    'LAB-MEC-009',
    'Vernier Caliper',
    'Precision Metrology',
    'Mechanical',
    'Stainless steel digital vernier caliper with 0.01 mm resolution, zero-setting at any position, and metric/imperial conversion for precision inspection.',
    'Wipe measuring jaws clean before zeroing. Do not apply excessive thumb force on moving parts and return inside the cushioned storage box.',
    'Block D, Room 104 - Metrology & Quality Lab',
    '/images/vernier-caliper.svg',
    8, 8, 'available',
    '{"range":"0 - 150 mm","resolution":"0.01 mm","accuracy":"±0.02 mm","material":"Hardened Stainless Steel"}'::jsonb
  ),
  (
    'LAB-PHY-010',
    'Electronic Components Kit',
    'Circuit Prototyping',
    'Physics',
    'Organized component laboratory kit containing precision resistors, ceramic/electrolytic capacitors, op-amps, 555 timers, transistors, LEDs, and power module.',
    'Avoid exceeding current limits on ICs and LEDs. Restock unused discrete components into their labeled compartments before check-in.',
    'Science Block, Room 110 - Applied Physics Lab',
    '/images/components-kit.svg',
    8, 8, 'available',
    '{"contents":"600+ Components","ics":"LM358, NE555, 74HC595","power":"3.3V / 5V Breadboard Supply","case":"Anti-static Organizer"}'::jsonb
  )
ON CONFLICT (equipment_code) DO NOTHING;

# Update: MagNet rig controller schematic

Built on your current main (commit 4ea748d, "Added roboroute & greenhouse info"). Copy these over your repo, check locally, then commit. No JS/CSS changes, so no rebuild is needed.

## Files
- projects.html (replace)
- img/magnet-rig-schematic.png (full sheet, 2400 px wide)
- img/magnet-schematic-coil-driver.png (zoomed: op-amp + MOSFET constant-current loop)
- img/magnet-schematic-current-reversal.png (zoomed: relay current reversal)

## What changed
- MagNet section: kicker now includes KiCad and ESP32; new "Rig controller board (KiCad)" block after the existing images, with a short description (XIAO ESP32-S3 + MLX90393 over STEMMA QT, constant-current coil driver, relay reversal, INA219 + thermistor logging, USB-C with resettable fuse) and the two zoomed views side by side, then the full sheet below. Facts come from the schematic and hardware/parts-list.md in the pinn-field-mapping repo.
- Smart greenhouse: also includes the custom KiCad PCB line from the last zip (kicker "Arduino · C++ · KiCad", plus "We also designed a custom KiCad PCB for the circuit."), which wasn't in your latest commit yet.

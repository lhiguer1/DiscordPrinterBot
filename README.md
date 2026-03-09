# Epson CUPS Container (Local Build)

This repository includes `Dockerfile.cups-epson`, which builds a local CUPS image on top of `olbat/cupsd` and installs Epson TM/BA driver packages from `epson-tm-driver/`.

## Requirements

- Docker with Linux containers
- `amd64` host/runtime (this Dockerfile installs `amd64` Epson packages)
- USB printer access from the Docker host (run commands from WSL/Linux, not plain Windows paths)

## Build

```bash
docker build -f Dockerfile.cups-epson -t cupsd-epson:local .
```

## Run

```bash
docker rm -f cupsd 2>/dev/null || true
docker run -d --name cupsd \
  --privileged \
  -p 631:631 \
  -v /dev/bus/usb:/dev/bus/usb \
  -v /var/run/dbus:/var/run/dbus \
  cupsd-epson:local
```

## Verify Installed Epson Packages

```bash
docker exec -it cupsd dpkg -l | grep -E 'ep-client|ep-core|ep-escpos|epson-cups-escpos|tmt-cups'
```

Expected state is `ii` for all listed packages.

## CUPS Web UI

Open:

- `http://localhost:631`

Add your Epson printer and select the installed Epson model/PPD as needed.

## Troubleshooting

- `modprobe: FATAL: Module ppdev not found ...` can appear on WSL2 and is typically non-fatal for USB printing.
- If `/dev/bus/usb` is empty in the container, USB passthrough is not configured on the host side yet.
- If CUPS is unreachable, check logs:

```bash
docker logs cupsd
```

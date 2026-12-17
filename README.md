<p align="center">
  <a href="https://meshngr.com"><img src="docs/assets/icons/meshngr-app-icon.svg" alt="Meshngr app icon" width="96" height="96"></a>
</p>

<h1 align="center">Meshngr</h1>

<p align="center"><strong>Off-grid mesh messaging</strong></p>

<h3 align="center">Messages that get through when the mobile network doesn't</h3>

<p align="center">
  Message friends, neighbours and your group over small LoRa radios. No accounts, no servers, no cell towers.
</p>

<p align="center">
  <a href="https://meshngr.com"><strong>meshngr.com</strong></a> &nbsp;·&nbsp;
  <a href="https://apps.apple.com/app/id6846440189">App Store (coming soon)</a> &nbsp;·&nbsp;
  <a href="https://meshngr.com/getting-started/">Getting started</a> &nbsp;·&nbsp;
  <a href="https://meshngr.com/support/">Support</a>
</p>

<p align="center">
  <img src="docs/assets/og-card.jpg" alt="Meshngr: messages that get through when the mobile network doesn't" width="720">
</p>

## How it works

Your message starts with you and hops from helper to helper, from across town to long regional distances, even hundreds of kilometres when helpers are well placed.

1. **Onboard your radio.** Switch on your MeshCore Companion radio, hold it close to your phone, and pair it in three guided steps.
2. **Find and approve contacts.** Nearby radios show up under Discovered nearby. Approve the people you know or scan each other's QR code.
3. **Create and share groups.** Start shared groups for friends, neighbours or your team, and write just like normal texting.
4. **Connect through helpers and the map.** Messages hop across local helpers (repeaters), and you can view contacts, helpers and routes on the offline map.

<p align="center">
  <img src="docs/assets/screens/en/01-home.jpg" alt="Contacts and groups on Home" width="200">
  &nbsp;
  <img src="docs/assets/screens/en/06-route-helpers.jpg" alt="See how a message travelled" width="200">
  &nbsp;
  <img src="docs/assets/screens/en/03-offline-map.jpg" alt="Offline map" width="200">
</p>

## Features

- **Simple radio onboarding:** guided Bluetooth pairing that keeps your radio's own settings (a radio with none yet gets the preset for where you are, such as EU/UK 869.618 MHz), and a built-in test radio to try the app without hardware.
- **Contacts and Discovered nearby:** approve people you know, add contacts by QR code, and see when each person was last heard.
- **Groups and private chats:** message one person privately or create shared groups for friends and neighbours.
- **Helpers and offline maps:** save your local area with street names and offline search, see helpers on the map, and trace message routes.
- **Clear delivery status:** see when a message is sent, caught by a helper along the way, and delivered at the other end.
- **Private by design:** no accounts, no cloud servers, no tracking. Everything stays on your own radio and phone.

## What you need

An iPhone and a LoRa radio running **MeshCore Companion (Bluetooth)** firmware, which you buy separately. Meshngr itself is a one-time purchase on the App Store (5.99 EUR or the local equivalent), with no subscription, no account and no in-app purchases. No SIM card is needed. The [Getting started guide](https://meshngr.com/getting-started/) walks you through setup and flashing.

- [meshcore.co.uk](https://meshcore.co.uk/): the official MeshCore project site and list of supported radios.
- [flasher.meshcore.co.uk](https://flasher.meshcore.co.uk/): the official web flasher. Choose the Companion (Bluetooth) firmware for your device.
- [MeshCore on GitHub](https://github.com/meshcore-dev/MeshCore) and the [MeshCore FAQ](https://github.com/meshcore-dev/MeshCore/blob/main/docs/faq.md).

Meshngr is an independent app and isn't affiliated with the MeshCore project. Meshngr is not an emergency service: always call 112 (or your local emergency number) when mobile service is available.

## Languages

The app and the website are in English, Danish and German.

- [meshngr.com/dk](https://meshngr.com/dk/): Dansk
- [meshngr.com/de](https://meshngr.com/de/): Deutsch

## Support and feedback

- Email [support@meshngr.com](mailto:support@meshngr.com).
- Found a bug or have an idea? [Open an issue](https://github.com/Mbo7682/meshngr-web/issues) in this repository. Bugs and ideas we take on appear on the [support board](https://meshngr.com/support/).
- Please keep personal details out of public issues, such as your name, email address, phone number, location or message contents. Send those by email instead.
- [Privacy policy](https://meshngr.com/privacy/)

## About this repo

This repository is the source of the [meshngr.com](https://meshngr.com) website, served from `docs/` with GitHub Pages. The Meshngr app itself is closed source. Notes for editing the site are in [DEVELOPING.md](DEVELOPING.md).

Map data on the site is © OpenStreetMap contributors, ODbL. Unless a file says otherwise, the site text and images are all rights reserved.

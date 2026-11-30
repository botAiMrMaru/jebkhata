# Jebkhata (जेबखाता)

A private pocket ledger for your personal expenses, loans, EMIs and udhaar. Your money stays on your phone or computer. Nothing is uploaded.

This is a personal app, completely separate from SOBO Terminal and from Ganesh Bhandar.

## Open it on the web

https://botaimrmaru.github.io/jebkhata/

The website is only the app itself. It does not store your numbers on any server.

## Install on your Android phone

1. Download [JEBKHATA.apk](https://github.com/botAiMrMaru/jebkhata/releases/latest/download/JEBKHATA.apk).
2. Open the file. If Android warns that it is not from the Play Store, tap **More details**, then **Install anyway**.
3. Look for the gold coin icon named **Jebkhata**.
4. On first open, pick a language, set a 4–6 digit PIN, and start with an empty khata (recommended).
5. Allow the microphone if you want to say things like “200 petrol”.

The phone app works without internet. Keep a backup file in a safe place in case you change phones.

## Install on your Windows PC

1. Download [Jebkhata-Setup.exe](https://github.com/botAiMrMaru/jebkhata/releases/latest/download/Jebkhata-Setup.exe) (about the size of a normal program).
2. Double-click it. If Windows shows a blue box that says “Windows protected your PC”, click **More info**, then **Run anyway**. That box appears because there is no paid security certificate.
3. Open **Jebkhata** from your desktop and set your PIN. It works offline.

You can also skip the installer and use [Jebkhata-Portable.exe](https://github.com/botAiMrMaru/jebkhata/releases/latest/download/Jebkhata-Portable.exe), or install from Chrome/Edge: open the web link and click the install icon in the address bar.

## Moving data between phone and PC

In **Mine → Encrypted backup**, export a `.jebkhata` file. Copy that file to the other device and use **Import backup**. You will need the same PIN. The file is unreadable without it.

## Privacy, in plain words

- Your numbers live only on the device you are using, inside a locked box (IndexedDB, encrypted with AES-GCM).
- Your PIN is not stored. It is used to unlock the box, then forgotten when you lock the app.
- There is no account and no cloud project for this app.
- A backup leaves the device only when you export it.
- The WhatsApp reminder only opens WhatsApp with a message ready. Nothing is sent until you tap send.

Please remember your PIN. There is no “forgot PIN” email.

## Sample data

On first setup you can load sample numbers to look around. They are clearly marked **SAMPLE**. Start empty if you want only your real numbers.

## Cost

₹0. The website is free GitHub Pages. The apps are free to install.

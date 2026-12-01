# Jebkhata (जेबखाता)

A private pocket ledger for your personal expenses, loans, EMIs and udhaar. Your money stays on your phone or computer. Nothing is uploaded.

This is a personal app, completely separate from SOBO Terminal and from Ganesh Bhandar.

## What's new in version 3

A new entry screen: Income / Expense / Transfer, date and time with arrows, chips for every account (cash, banks, cards, UPI/wallets), **Udhar given**, **Udhar taken** and loans, a person picker for udhaar (it goes into your udhaar ledger), a + chip to add or rename an account, a big amount, a note, scrolling categories, and a calculator keypad with a tick.

Home has a month navigator with income / expense / leftover, a calendar or list view, and a filter. The + button and greeting no longer hide under the status bar or the bottom bar on tall and foldable phones.

Forty-nine extra tools are listed in [FEATURES.md](FEATURES.md) and in the app under **Mine → What's new**.

The usual Android file is still the **lite** build (no SMS). Install it over the old app. Your PIN and numbers stay.

## What's new in version 2

Made for faster everyday use, still private, still free.

**Easier home screen.** Today / this week / this month at a glance, a “needs your attention” card, one-tap buttons for things you enter often, search at the top, and swipe to edit or delete. You can undo a quick save.

**Your bank accounts.** Add savings, credit cards, wallets, cash and UPI. Transfers stay on the device. Put the last 4 digits of an account so bank messages can match it.

**Catch spending automatically (no paid service):**
- On **any device**: import a bank or card statement (CSV is best; Excel should be saved as CSV; PDF text is best-effort) or paste any bank SMS or email.
- An optional Android build can also read bank SMS on the phone only. Google Play Protect may block that build, so the usual download does **not** read SMS.

**Gmail.** Jebkhata does not keep your mail in the cloud. In-app Gmail is ready, but it needs a one-time free Google login setup (a “client ID”) before you can tap Connect. Until then, paste a bank email or import a file. See `site/GMAIL.txt`. The Android SMS path does not need Gmail.

**More tools.** Recurring bills detector, bill reminders (allow notifications if you want a banner), split/udhaar with a WhatsApp link you send yourself, EMI prepayment trial, card due dates and utilisation, savings goals, net worth over time, tags, receipt photos, monthly PDF/share, cash-flow forecast, daily spend alert, dark/light and Hindi/English, encrypted backup.

If you already use version 1, install this over it. Your PIN and numbers stay. The Android app is signed with the same key so it upgrades in place.


## Open it on the web

https://botaimrmaru.github.io/jebkhata/

The website is only the app itself. It does not store your numbers on any server.

## Install on your Android phone

1. Download [JEBKHATA.apk](https://github.com/botAiMrMaru/jebkhata/releases/latest/download/JEBKHATA.apk) (this is the recommended **lite** build, also saved as [JEBKHATA-LITE.apk](https://github.com/botAiMrMaru/jebkhata/releases/latest/download/JEBKHATA-LITE.apk)). It does not read SMS, so phone security screens are much less likely to block it.
2. Open the file. If Android warns that it is not from the Play Store, tap **More details**, then **Install anyway**. If Google Play Protect says the app is blocked, use this lite file, not the SMS file.
3. Look for the gold coin icon named **Jebkhata**. Install it over the old app — your PIN and numbers stay.
4. On first open, pick a language, set a 4–6 digit PIN, and start with an empty khata (recommended).
5. Allow the microphone if you want to say things like “200 petrol”. Allow the camera only if you want to attach a receipt photo.
6. To add bank spending: in **Mine → Import a statement**, pick a CSV or paste a bank SMS/email, then confirm with one tap.

An optional [JEBKHATA-SMS.apk](https://github.com/botAiMrMaru/jebkhata/releases/latest/download/JEBKHATA-SMS.apk) can read bank SMS on the device. Play Protect often blocks that one. Prefer the lite file above.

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

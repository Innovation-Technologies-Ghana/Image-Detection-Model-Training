# Identity Detector

A small Next.js web app for **photo verification**. Upload an image, and a custom-trained YOLO
model checks whether it matches the registered person, returning a verdict and a confidence score.

The model is trained on the [Ultralytics Platform](https://platform.ultralytics.com) and served
from a Platform **dedicated endpoint**. The Next.js app on Vercel proxies the request and
authenticates it with an Ultralytics **API key** that never reaches the browser.

```
Browser ──upload──▶ Next.js /api/predict (Vercel)
                          │  Authorization: Bearer ULTRALYTICS_API_KEY
                          ▼
                    Ultralytics dedicated endpoint
                          │  YOLO model (target class + background class)
                          ▼
                    boxes + confidence ──▶ "This is a match — 94.2%"
```

## Features

- Drag-and-drop or file-picker upload
- Webcam capture with **Capture & scan**
- Images resized and re-encoded **in the browser** (≤1280 px, <4.5 MB) so they fit Vercel's request limit
- Bounding boxes drawn over the uploaded photo
- Clear verdict: **This is a match** / **Not a match** / **No person detected**, with a confidence meter
- Friendly handling of cold starts, `401`, `429` and network failures
- Generic UI: the target class name is configured with `TARGET_CLASS`, so the same app works for any model
- About page explaining how detection, privacy, and the stack work

## Tech stack

| Layer | Choice |
|---|---|
| Framework | Next.js 16 (App Router, TypeScript) |
| Hosting | Vercel |
| Model serving | Ultralytics Platform dedicated endpoint (scale-to-zero) |
| Model | YOLO object detector with a configurable target class |
| Auth | Ultralytics Platform API key, server-side only |

## Repository layout

```
identity-detector/
├── app/
│   ├── page.tsx                 # upload/webcam UI, resize, box overlay, verdict
│   ├── page.module.css
│   ├── about/
│   │   ├── page.tsx             # about page (how it works, privacy, stack)
│   │   └── about.module.css
│   ├── layout.tsx
│   ├── globals.css
│   └── api/
│       └── predict/route.ts     # proxy to the Ultralytics endpoint
├── .env.example
├── next.config.ts
├── vercel.json
└── package.json
```

## Environment variables

Copy the template and fill it in:

```bash
cp .env.example .env.local
```

| Variable | Required | Description |
|---|---|---|
| `ULTRALYTICS_API_KEY` | yes | Platform key created in **Settings → API Keys**. Must be the key bound to the endpoint at creation time. |
| `ULTRALYTICS_ENDPOINT` | yes | Endpoint URL from the deployment's **Predict** tab. `/predict` is appended automatically. |
| `TARGET_CLASS` | no | Class name that counts as a match. Defaults to `joshua`; set it to your own model's class (e.g. `person`). |

All are server-only. Do **not** add a `NEXT_PUBLIC_` prefix, and never commit `.env.local`.

## Run locally

```bash
npm install
npm run dev
```

Open <http://localhost:3000>. If the env vars are missing the upload fails with a clear
"server is not configured" message.

```bash
npm run lint
npm run build
```

## Deploy

### 1. Create the API key first

1. Sign in at <https://platform.ultralytics.com>
2. Open **Settings → API Keys** and create a key
3. Copy it immediately — it is usually shown only once

> A dedicated endpoint is bound to the key that exists when the deployment is created. Create the
> key **before** deploying the endpoint, or copy the bound key from the deployment's
> **Predict → Docs** tab.

### 2. Deploy the model as an endpoint

1. Open the trained model → **Deploy**
2. Choose a region close to your users
3. Keep the default **1 vCPU / 2 GiB** (free, scales to zero)
4. **Create Deployment** and wait for status **Ready**
5. Copy the endpoint URL and note the class name your model outputs

Test it before touching the web app:

```bash
curl -X POST "$ULTRALYTICS_ENDPOINT/predict" \
  -H "Authorization: Bearer $ULTRALYTICS_API_KEY" \
  -F "file=@photo.jpg" \
  -F "conf=0.25" \
  -F "normalize=true"
```

### 3. Push to GitHub

```bash
git init
git add -A
git commit -m "feat: identity detector with Ultralytics endpoint"
gh repo create identity-detector --public --source=. --push
```

Confirm that `.env.local`, any dataset and any local weights are **not** in the commit.

### 4. Deploy on Vercel

1. Go to <https://vercel.com/new> and import the repository
2. Framework preset: **Next.js** (pinned by `vercel.json`)
3. **Settings → Environment Variables** → add `ULTRALYTICS_API_KEY`, `ULTRALYTICS_ENDPOINT` and,
   if needed, `TARGET_CLASS` for Production, Preview and Development
4. **Settings → Functions → Region** → choose a region near your users
5. Deploy and open the `*.vercel.app` URL

## API

### `POST /api/predict`

Multipart form field: `image` (JPG/PNG/WebP).

```json
{
  "matched": true,
  "name": "Match",
  "confidence": 0.942,
  "boxes": [
    { "label": "joshua", "confidence": 0.942, "x1": 0.21, "y1": 0.18, "x2": 0.63, "y2": 0.86 }
  ]
}
```

Box coordinates are normalized `0–1` relative to the image, so the browser can draw them at any
display size. A match requires the `TARGET_CLASS` detection at **≥ 0.6** confidence.

### `GET /api/predict`

Returns `{ "configured": true | false }`. Useful for checking that the environment variables made it
into a deployment without exposing their values.

## Model notes

- The detector should be trained with **two classes**: the target person (index `0`) and a
  background/other class (index `1`).
- More training images produce a more reliable model. A few hundred varied photos (different
  lighting, angles, distances and backgrounds) are a better starting point than a few dozen.
- Keep class names stable between training runs and deployments; `TARGET_CLASS` must match the
  class name the endpoint returns.
- The dataset can stay private. Only the trained weights needs to be deployed; the raw photographs
  never have to leave your machine or the training platform.

## Troubleshooting

| Symptom | Cause / fix |
|---|---|
| `Server is not configured` | `ULTRALYTICS_API_KEY` / `ULTRALYTICS_ENDPOINT` missing. Add them locally and restart, or add them in Vercel and redeploy. |
| `rejected the API key (401)` | The key is not the one bound to the endpoint. Copy it from **Predict → Docs**. |
| First scan takes ~30–60 s | The endpoint scaled to zero. Warm it via `/health` before a demo. |
| `Detection service is busy (429)` | Too many concurrent requests. Wait and retry. |
| Always "Not a match" | `TARGET_CLASS` does not match the class name returned by the endpoint. Check the curl response. |
| Boxes are misplaced | Ensure `normalize=true` is sent. The route handles both normalized and pixel coordinates. |

## Privacy

Images are forwarded to the configured inference endpoint for processing and are not stored by this
application. The repository contains source code only — no training photographs and no model
weights.

## Deployment checklist

- [ ] Ultralytics API key created and stored server-side
- [ ] Model deployed as a dedicated endpoint and tested with curl
- [ ] `ULTRALYTICS_API_KEY`, `ULTRALYTICS_ENDPOINT` and `TARGET_CLASS` set in Vercel
- [ ] GitHub repository contains source only (no photos, weights or `.env.local`)
- [ ] Live URL tested with a matching and a non-matching photo

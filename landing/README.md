This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy to Cloudflare Workers

The GitHub Actions workflow deploys this app to Cloudflare Workers on pushes to `master`. Add these repository secrets in GitHub:

- `CLOUDFLARE_API_TOKEN` — a Cloudflare API token with permission to deploy Workers
- `CLOUDFLARE_ACCOUNT_ID` — the Cloudflare account ID

The workflow builds and deploys using the OpenNext Cloudflare adapter. You can also deploy locally from this directory with `npm run deploy` after authenticating Wrangler with the same Cloudflare account.

## Contact form email

The contact API sends submissions through Resend when `RESEND_API_KEY` is configured as a secret on the `runprocesszero-landing` Worker. Configure it as a Worker secret, not a plaintext variable.

From this directory, add the key securely with Wrangler:

```bash
npx wrangler secret put RESEND_API_KEY --name runprocesszero-landing
```

Use a Resend API key that can send mail, and make sure `runprocesszero.01a.in` is verified in Resend. The default recipient is `hello@runprocesszero.com` and the default sender is `Process Zero <noreply@runprocesszero.01a.in>`. To change either address, set the Worker variables `CONTACT_TO_EMAIL` or `CONTACT_FROM_EMAIL`. `CONTACT_WEBHOOK_URL` is an optional additional delivery target.

If a Resend key was previously stored as a plaintext variable, revoke it in Resend, delete that variable from the Worker, and add a newly generated key as a secret.

Keep the Resend key in the Cloudflare Worker secret store, not in GitHub Actions or a checked-in environment file. GitHub Actions only needs the Cloudflare deployment credentials listed above.

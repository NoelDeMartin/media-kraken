# Running the ATProto prototype

Tested with Node 26.10 and pnpm 12.8.1.

## 1. Check out the repositories

The patches were made from these commits:

| Repository   | Commit     | Patch                |
| ------------ | ---------- | -------------------- |
| media-kraken | `1b62f2cd` | `media-kraken.patch` |
| aerogel      | `5cd3bb37` | `aerogel.patch`      |
| soukai       | `dfd287b2` | `soukai.patch`       |

Media Kraken finds the local sources through a `.code-workspace` file, in its own folder or up to 3 levels above.
If you don't have one that includes Aerogel and Soukai, create it (adjusting the paths):

```json
{
    "folders": [{ "path": "media-kraken" }, { "path": "aerogel" }, { "path": "soukai" }]
}
```

## 2. Start a local PDS

```sh
cd media-kraken
pnpm dev:serve-pds
```

This is the equivalent of `pnpm dev:serve-pod`. It runs `scripts/serve-pds.js`, which starts the PDS from `@atproto/dev-env`.
It creates the accounts `alice.test` and `bob.test`, with password `secret`. It uses ports 2582 and 2583.

## 3. Start Media Kraken

Add this to `media-kraken/.env`, together with your usual `VITE_TMDB_API_KEY`:

```sh
VITE_ATPROTO_HANDLE_RESOLVER=http://localhost:2583
VITE_ATPROTO_PLC_URL=http://localhost:2582
```

Then, in another terminal:

```sh
cd media-kraken
pnpm dev:atproto --force
```

Open the `http://127.0.0.1` url that it prints, not `localhost`, because OAuth redirects back to `127.0.0.1`.
Log in from Configuration > Connect account, using `alice.test`.

`--force` is only necessary the first time. It rebuilds Vite's cache, otherwise you may see
"atProperty is not a function".

## 4. Inspect the data

Most of the data is in a private space, and only public lists are in the public repo. You can browse both with
[PDSls](https://pds.ls), which runs in the browser and connects directly to the local PDS:

1. In <https://pds.ls/settings>, set "PLC Directory" to `http://localhost:2582`.
2. In <https://pds.ls/account/add>, enter the DID printed by `pnpm dev:serve-pds`. `alice.test` won't work, because
   handles are resolved using public DNS.
3. Select the "View non-public records" permission, and log in with password `secret`.
4. Open <https://pds.ls/spaces>, and look for `com.noeldemartin.mediakraken.collection`.

Public lists don't need a login, open <https://pds.ls/localhost:2583> after setting the PLC Directory.

The browser may ask for permission to access the local network, or block it. In that case, run PDSls locally (it needs
[Bun](https://bun.sh)) and follow the same steps in `http://127.0.0.1:13213`:

```sh
git clone https://tangled.org/pds.ls/pdsls
cd pdsls
bun install
bun run dev
```

Reset the PLC Directory when you're done, otherwise real accounts won't resolve.

## Good to know

- Restarting the PDS deletes its data and creates new accounts. Clear the site data in the browser as well.
  In PDSls, log in again with the new DID.
- `pnpm dev` still runs the app with Solid.
- Lint and type-checks fail in Aerogel and Media Kraken, because they use the published Soukai and Aerogel packages.
- To run the new engine tests: `cd soukai/packages/soukai-bis && pnpm vp test --run src/engines/AtprotoEngine.test.ts`

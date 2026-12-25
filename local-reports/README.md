# Zulip · Topic handoff

Catch up on busy topics by channel, see how many people participated and isolate topics with unread messages.

This offline companion was added to the [sammi1223 fork](https://github.com/sammi1223/zulip) on 2026-12-25 with AI assistance. [Upstream Zulip](https://github.com/zulip/zulip) retains its original attribution and licensing. This addition runs independently of the server and does not change application routes.

## Try it locally

1. Download [index.html](index.html) with the GitHub **Download raw file** button and open it in a browser. The page starts with synthetic examples.
2. Choose **Open JSON file** to read an authorized local export. Supply an array or an object containing a `messages` array. Use a single snapshot up to 10 MiB. Combine pages without repeating IDs.
3. Filter the table and export matching rows as JSON. Summary cards reflect the full selection before text search. Data stays in memory. Treat the results as sensitive if the input is private.

Use GET /api/v1/messages with standard message flags. Channel messages need id, type, stream_id, display_recipient, subject, sender_id, timestamp and flags. Topic names are lowercased for grouping within each channel. Private messages are excluded. Unread counts reflect the exporting user. Exports retain channel and topic names but omit message bodies and sender identifiers.

[Upstream API source](../zerver/openapi/zulip.yaml) · [DOM tests](report.test.cjs)

## Run the tests

Copy `index.html` and `report.test.cjs` to an empty directory outside the monorepo. With Node.js 24+ installed, run the following there.

```sh
npm install --no-save jsdom@31.0.1
node --test report.test.cjs
```

The tests use isolated jsdom documents and synthetic fixtures. They need no application backend or credentials.

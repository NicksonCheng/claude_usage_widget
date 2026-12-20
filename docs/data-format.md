# Data format

The widget keeps the latest numbers in one JSON file, `usage.json`. Other clients, such as a future iPhone widget, can read the same file.

```json
{
  "schemaVersion": 1,
  "capturedAt": 1766242800,
  "source": "statusline",
  "windows": {
    "fiveHour": { "usedPercentage": 23.5, "resetsAt": 1766250000 },
    "sevenDay": { "usedPercentage": 41.2, "resetsAt": 1766700000 }
  }
}
```

| Field | Meaning |
|---|---|
| `schemaVersion` | Always `1`. A breaking change raises the number. |
| `capturedAt` | When Claude last reported these numbers, in Unix epoch seconds. |
| `source` | `statusline` (sent by Claude Code after a response) or `cli` (from running `/usage`). |
| `windows.fiveHour` | The five-hour session limit. |
| `windows.sevenDay` | The weekly limit. |
| `usedPercentage` | How much of the limit is used, from 0 to 100. |
| `resetsAt` | When the window resets, in Unix epoch seconds. |

The file never contains account details, session IDs, file paths or conversation content.

## Reading the file

- Either window can be missing. Show it as unknown, not as 0%.
- Once `resetsAt` has passed, the percentage belongs to a finished window.
- Ignore the file if `schemaVersion` is not one you know.

## How updates are merged

Several Claude Code sessions can report at the same time, so each window is merged separately:

1. A later `resetsAt` means a new window, and it replaces the old one. Times within two minutes of each other count as the same window.
2. Within the same window the higher percentage wins, because usage only grows until the reset.
3. Numbers from `/usage` replace the stored ones even if they are lower, unless something newer has arrived since the command started.

Claude Code also runs the status line when no new response came back. Those runs are ignored, so `capturedAt` always shows the real age of the numbers.

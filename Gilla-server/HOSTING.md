# Host Gilla for friends

## 1. Upload the server to GitHub

1. Unzip the download on your PC.
2. Open the `111bbbccc/lilla2` repository on GitHub.
3. Choose **Add file → Upload files**. Drag in the extracted **Gilla-server** folder and commit the upload to `main`. The repo should show `Gilla-server/package.json` alongside the existing `assets`, `index.html`, and `index.svg`.
4. Keep the extracted **Gilla-clean** folder on your PC. It contains the two game pages you will configure after Render gives you a URL.

## 2. Create the Render Web Service

1. In the Render dashboard, choose **New → Web Service** and connect your GitHub account.
2. Select `111bbbccc/lilla2`. If it is missing, grant the Render GitHub app access to that repository.
3. Enter these settings.

| Setting | Value |
| --- | --- |
| Name | A name you choose, such as `lilla2-friends` |
| Branch | `main` |
| Runtime | Node |
| Root Directory | `Gilla-server` |
| Build Command | `npm ci` |
| Start Command | `npm start` |
| Health Check Path | `/healthz` |

4. Under **Environment Variables**, add `ROOM_CODE` with a private code of 6–8 letters or digits. Share the code with your friends privately.
5. Choose an instance plan and deploy. Once the service is live, copy its public `https://…onrender.com` address. Add `/healthz` in your browser to check it returns **Gilla friends server**.

## 3. Connect the game pages

1. Open PowerShell in the extracted download folder. Run the following command with your actual Render address. Use just the HTTPS address, without `/ws`.

```powershell
node .\Gilla-server\configure-client.cjs https://your-service.onrender.com
```

2. Upload the updated **Gilla-clean/index.html** and **Gilla-clean/index.svg** as replacements at the **root** of `lilla2`, next to `assets`. Commit the upload to `main`.
3. Copy that commit's full SHA from GitHub. Replace `YOUR_COMMIT_SHA` in this link before opening or sharing it.

```text
https://cdn.jsdelivr.net/gh/111bbbccc/lilla2@YOUR_COMMIT_SHA/index.svg
```

## 4. Join from Chrome

1. Everyone opens the updated link, waits for loading to finish, and selects **Enter PC Mode**.
2. Use the **Room** screen on the in-game computer. Enter the same code you set as `ROOM_CODE` and submit it.
3. Move around and check that each player can see the others. If the game says it cannot connect, check that `/healthz` works and that you uploaded both configured game files.

The server supports one room with up to 10 players. The game and its assets stay on GitHub. The server handles player connections, movement, doors, and voice signaling. Live voice can depend on the players' networks.

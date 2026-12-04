# Understanding the GitContext frontend

## In one sentence
A React app where a user logs in, connects GitHub, indexes a repository and asks questions about its code.

## The layers

    Page  ->  Hook  ->  Service  ->  api.js  ->  Backend

| Folder | Question it answers | Example |
|---|---|---|
| `pages` | What does a whole screen show? | `Dashboard.jsx` |
| `components` | What is a reusable piece of a screen? | `RepositoryCard.jsx` |
| `layouts` | What frame surrounds the pages? | `DashboardLayout.jsx` (sidebar) |
| `hooks` | What data and logic does a screen need? | `useRepositories.js` |
| `services` | Which backend address do we call? | `repository.service.js` |
| `context` | What must the whole app know? | `AuthContext.jsx` (current user) |

## Reading order
1. `main.jsx`: starts React and wraps the app in the router and login context.
2. `App.jsx`: matches addresses to pages.
3. `services/api.js`: sends requests and renews the login.
4. `context/AuthContext.jsx` and `components/ProtectedRoute.jsx`: who is logged in.
5. `pages/Login.jsx` and `pages/OAuthCallback.jsx`: logging in with GitHub or Google.
6. `hooks/useRepositories.js` and `pages/Dashboard.jsx`: loading and showing data.
7. `hooks/useChat.js` and `components/ChatWindow.jsx`: the chat.

## React ideas used here

| Idea | Plain meaning | Where to look |
|---|---|---|
| Component | A function that returns what to show | `Sidebar.jsx` |
| Props | Values a parent gives a child | `RepositoryCard` receives `repository` |
| State (`useState`) | Data that redraws the screen when it changes | the name field in `Profile.jsx` |
| Effect (`useEffect`) | Work done after drawing, such as loading data | `Chat.jsx` |
| Custom hook | Reusable logic that uses other hooks | `useChat.js` |
| Context | Shares a value without passing it through every level | `AuthContext.jsx`, `WorkspaceContext.jsx` |
| Route | An address linked to a page | `App.jsx` |

## Code analysis
`pages/Analysis.jsx` shows what the analyzer found: files, functions, imports and calls.
`utils/graph.js` turns the graph into the lists on that page.

## Code Map
`utils/map.js` decides which boxes and lines to show, `utils/layout.js` places them, and
`components/map` draws the diagram and the source panel. Run `npm test` for the map logic.

The area buttons (Frontend, Backend, …) come from `step8_graph/stack.py` in the AI service,
which reads manifests and imports. Only the "Explain" buttons use the AI.

## Three flows

**Logging in (GitHub or Google)**
1. `Login.jsx` asks the backend for a login address and goes there.
2. The user approves on GitHub or Google. We never see their password.
3. They return to `OAuthCallback.jsx` with a one-time code.
4. The backend swaps the code for the profile and returns an access token (15 minutes) and a refresh token (7 days).

**Expired access token**
1. A request gets `401`.
2. `api.js` sends the refresh token and receives a new pair.
3. The first request is repeated. The user notices nothing.
4. A refresh token works only once, so requests take turns.

**Asking a question**

    ChatWindow -> useChat.ask -> chat.service -> backend -> AI service -> Gemini or Claude
    answer and sources come back the same way

The backend adds the last 6 messages, and recent GitHub activity for history questions.
"Review code for bugs" follows the same path to `/review`, which checks files in batches.

## Interview questions and short answers

**Why a service layer?** Addresses live in one place, so a backend change means one edit.

**Why custom hooks?** They keep loading and error logic out of the screen code.

**Is `ProtectedRoute` real security?** No. It only controls what is shown. The backend checks the token on every request.

**Where are tokens stored?** The access token is in memory. The refresh token is in `localStorage` so login survives a reload. The risk is that malicious script on the page could read it. An `httpOnly` cookie would be safer and needs a backend change.

**How do you avoid script injection in chat answers?** The text is rendered by React, which escapes it. No raw HTML is inserted.

**How does the repository status update?** The page asks again every 5 seconds, only while indexing is running.

## Practise
1. Add the file count to the repository page.
2. Add one more background color in `theme.js`.
3. Show the date under each chat message.

## Run it

    npm install
    npm run dev

Open http://localhost:5173. The backend must be running on port 8000.

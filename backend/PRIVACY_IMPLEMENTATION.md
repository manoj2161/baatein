# Baatein backend privacy update

## New authenticated endpoints

Base path: `/api/privacy`

- `GET /` — returns `settings`, `closeFriends`, `restrictedUsers`, and `hiddenWords`.
- `PATCH /` — accepts `{ "settings": { "privateAccount": true } }`.
- `PATCH /lists` — accepts `{ "list": "closeFriends" | "restrictedUsers", "userId": "<id>", "action": "add" | "remove" }`.
- `PUT /hidden-words` — accepts `{ "words": ["spam", "abuse"] }` (maximum 100 words, 40 characters each).

Follow requests (authenticated, under `/api/users`):

- `GET /requests` — list pending requests.
- `PATCH /requests/:requesterId` — accepts `{ "action": "accept" | "reject" }`.

These follow-request endpoints are mounted under the existing `/api/users` router.

## Privacy behavior enforced by this backend

- Private accounts create pending follow requests rather than immediately adding followers.
- The account owner can accept or reject pending follow requests.
- Private accounts' profiles and posts are not returned to non-followers.
- Private-account posts are excluded from Discover for non-followers.
- Followers/following lists can be hidden, and private-account lists are unavailable to non-followers.
- Accounts with `hideFromSearch` enabled are omitted from the users listing.
- Message creation and sending honor `whoCanMessage`.
- Read receipts are not generated when the reader has disabled them.
- Typing events are not emitted when the sender has disabled typing indicators.
- Story records support `followers` or `closeFriends` audience and a `hiddenFrom` list. Story creation accepts multipart fields `audience` and `hiddenFrom` (JSON array string or array depending on multipart parser); Close Friends visibility is checked against the owner's `closeFriends` list.
- Comment permissions honor `whoCanComment`; comments containing the owner's hidden words are rejected.

## Important implementation boundaries

The schema stores several preferences for frontend consistency, but the existing backend does not yet implement all corresponding product flows. In particular, two-factor authentication, session/device management, account deactivation, download-data export, group conversations, post tagging/mention workflows, post-sharing endpoint, story replies/mentions, and restricted-account interaction semantics are not implemented by this update. The UI should label these as unavailable until their complete workflows are added.

The backend does not contain the Expo frontend. The frontend must call the privacy endpoints above and submit story audience/hidden-user fields for those features to take effect.

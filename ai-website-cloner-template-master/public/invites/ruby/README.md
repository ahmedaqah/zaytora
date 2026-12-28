# Ruby template (local build)
Standalone renderer: index.html + ruby.js + ruby.css + config.json + media/ (5 videos with posters).
- Same config conventions as /invites/_template: hero.name1/name2, event.*, location.*, schedule.*, rsvp.* (POST /invites/p/<slug>/rsvp), media.*.
- Studio editing: ?edit=1 + window.__ZAYTORA_INVITE__ + zaytora-live-values / zaytora-edit-setup messages (data-ze markers).
- Not yet wired: server-side routing to this renderer, PrivateTemplateCatalog field list, builder UI, music file.

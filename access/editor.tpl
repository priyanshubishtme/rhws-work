<dialog id="editor" aria-labelledby="editTitle">
  <h2 id="editTitle">Replace photo</h2>
  <p id="editRecord"></p>
  <div class="compare">
    <figure><img id="before" alt="Current photo"><figcaption>Current</figcaption></figure>
    <figure><div class="candidate"><img id="after" alt="Selected photo" hidden><span id="chooseHint">No file selected</span></div><figcaption>Replacement</figcaption></figure>
  </div>
  <input id="photoFile" aria-label="Choose replacement photo" type="file" accept="image/jpeg,image/png,image/webp">
  <p class="editHelp">Up to 8 MB. JPEG files keep their own metadata. PNG and WebP files are converted to JPEG.</p>
  <p class="editHelp">Saving updates the online previews and future downloads for everyone. The record, filename and register details stay the same. You can restore the original delivery.</p>
  <p id="editStatus" role="status"></p>
  <div class="editActions">
    <button id="restore" hidden>Restore original</button>
    <button class="secondary" id="dismiss">Cancel</button>
    <button class="primary" id="commitPhoto" disabled>Save replacement</button>
  </div>
</dialog>

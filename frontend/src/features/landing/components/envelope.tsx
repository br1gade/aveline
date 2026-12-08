/**
 * The envelope the hero's invitations come out of (design PD-218, the Unsealing): its back, its
 * pocket, its flap, its gold edge round the sides and foot (the top is the fold, not gilded) and
 * its seal, each a sibling of the deck's cards, so a card can wait between the back and the
 * pocket. Decoration only, drawn and moved by `landing.css`, and only while the page opens: with
 * no motion there is no envelope.
 */
export function Envelope() {
  return (
    <>
      <span aria-hidden="true" className="env-part env-back" />
      <span aria-hidden="true" className="env-part env-pocket" />
      <span aria-hidden="true" className="env-part env-flapwrap">
        <span className="env-flap" />
      </span>
      <span aria-hidden="true" className="env-part env-edge" />
      <span aria-hidden="true" className="env-part env-sealwrap">
        <span className="env-seal">
          <span className="env-seal-half is-left" />
          <span className="env-seal-half is-right" />
        </span>
      </span>
    </>
  );
}

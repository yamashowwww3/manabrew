import { SoundControls } from "@/components/SoundControls";
import { Modal } from "./Modal";
import { i18n } from "@/i18n/i18n";
import { msg } from "@lingui/core/macro";

export function SoundSettingsModal({ onClose }: { onClose: () => void }) {
  return (
    <Modal onClose={onClose} maxWidth="max-w-md">
      <Modal.Header onClose={onClose}>
        <h2 className="text-base font-semibold">{i18n._(msg`Sound settings`)}</h2>
        <p className="text-xs text-muted-foreground">
          {i18n._(msg`Mute sounds or adjust the app-wide volume. Changes apply immediately.`)}
        </p>
      </Modal.Header>
      <Modal.Body>
        <SoundControls />
      </Modal.Body>
      <Modal.Footer>
        <Modal.Close onClose={onClose} variant="ghost">
          {i18n._(msg`Done`)}
        </Modal.Close>
      </Modal.Footer>
    </Modal>
  );
}

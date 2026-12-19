import { useCallback, useEffect, useRef, useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { customerRequest } from "../../customerAuth";
import { DeliveryAddressSheet } from "./DeliveryAddressSheet";
import { emptyAddress, handoffTypes, type DeliveryAddress } from "./addressModel";
import "./delivery.css";

type SavedAddress = Omit<DeliveryAddress, "entranceCode" | "instructions">;
function fromSaved(value: SavedAddress): DeliveryAddress { return { ...value, entranceCode: "", instructions: "" }; }

export function DeliveryAddressSection({ active, testMode = false, onAddressChange }: { active: boolean; testMode?: boolean; onAddressChange?: (address: DeliveryAddress | null) => void }) {
  const [saved, setSaved] = useState<DeliveryAddress | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [confirmed, setConfirmed] = useState<DeliveryAddress | null>(null);
  const [draft, setDraft] = useState<DeliveryAddress>(emptyAddress);
  const [open, setOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const previousActive = useRef(false);
  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    if (!active) return;
    let mounted = true;
    customerRequest("/my/delivery-address").then(async response => {
      if (!response.ok) { if (mounted) setLoaded(true); return; }
      const result = await response.json() as { address: SavedAddress | null };
      if (mounted) { setSaved(result.address ? fromSaved(result.address) : null); setLoaded(true); }
    }).catch(() => { if (mounted) setLoaded(true); });
    return () => { mounted = false; };
  }, [active]);
  useEffect(() => {
    if (active && loaded && !previousActive.current && !confirmed && !saved) setOpen(true);
    if (!active) setOpen(false);
    if (loaded || !active) previousActive.current = active;
  }, [active, loaded, confirmed, saved]);
  useEffect(() => { onAddressChange?.(active ? confirmed : null); }, [active, confirmed, onAddressChange]);
  const displayed = confirmed ?? saved;

  async function save(address: DeliveryAddress) {
    const { street, postalCode, city, apartment, floor, locationType, handoff } = address;
    const response = await customerRequest("/my/delivery-address", { method: "PUT", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ street, postalCode, city, apartment, floor, locationType, handoff }) });
    if (!response.ok) throw new Error("save failed");
    const result = await response.json() as { address: SavedAddress };
    setSaved(fromSaved(result.address));
  }

  return <>
    {active ? <div className="delivery-checkout-details">
      <p className="delivery-unavailable" id="delivery-unavailable">{testMode ? "Testläge · Ingen riktig leverans beställs." : "Hemleverans kan inte beställas ännu."}</p>
      {displayed ? <div className="delivery-address-card">
        <h3>Din leveransadress</h3>
        <address>{displayed.street}<br />{displayed.postalCode} {displayed.city}
          {displayed.apartment ? <><br />Lägenhet {displayed.apartment}</> : null}
          {displayed.floor ? <><br />Våning {displayed.floor}</> : null}
          <br />{handoffTypes[displayed.handoff]}</address>
        {confirmed ? <p className="delivery-help">{testMode ? "Adressen används för denna testbeställning." : "Adressen är bekräftad för denna kassa."}</p> : <button className="delivery-primary" type="button" onClick={() => { setConfirmed({ ...displayed }); setNotice(""); }}>Använd denna adress</button>}
        <div className="delivery-card-actions">
          <button type="button" className="delivery-text-button" onClick={() => { setDraft({ ...displayed }); setOpen(true); }}><Pencil size={16} aria-hidden="true" />Ändra</button>
          <button type="button" className="delivery-text-button" onClick={() => { setDraft(emptyAddress()); setOpen(true); }}>Annan adress</button>
        </div>
      </div> : <button type="button" className="delivery-secondary" onClick={() => setOpen(true)}>Ange leveransadress</button>}
      {saved ? <div className="delivery-card-actions">
        {confirmed ? <button type="button" className="delivery-text-button" onClick={() => { setConfirmed({ ...saved }); setNotice(""); }}>Använd sparad adress</button> : null}
        <button type="button" className="delivery-text-button" onClick={async () => {
          try {
            const response = await customerRequest("/my/delivery-address", { method: "DELETE" });
            if (!response.ok) throw new Error("delete failed");
            setSaved(null); setNotice("Den sparade adressen har tagits bort.");
          } catch { setNotice("Adressen kunde inte tas bort. Försök igen."); }
        }}><Trash2 size={16} aria-hidden="true" />Ta bort sparad adress</button>
      </div> : null}
      <p className="delivery-help" role="status">{notice}</p>
    </div> : null}
    <DeliveryAddressSheet open={open} draft={draft} onDraft={setDraft} hasSaved={Boolean(saved)} onClose={close} onConfirm={async (address, remember, replace) => {
      setConfirmed(address); setDraft(address); setNotice("");
      if (remember && (!saved || replace)) {
        try { await save(address); }
        catch { setNotice("Adressen används för denna beställning men kunde inte sparas på kontot."); }
      }
      close();
    }} />
  </>;
}

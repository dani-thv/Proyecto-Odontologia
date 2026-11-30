import ClinicLogo from "@/components/ClinicLogo";
import { PhoneIcon } from "@/components/icons";

export default function ClinicFooter() {
  return (
    <footer className="clinic-footer">
      <div className="clinic-footer-brand">
        <ClinicLogo className="size-11 shrink-0" />
        <div>
          <p className="clinic-footer-name">García <span>&amp;</span> Osorio</p>
          <p>Odontopediatría · Ortodoncia · Ortopedia maxilar</p>
          <p>Más de 20 años trabajando por la salud bucal.</p>
        </div>
      </div>
      <div className="clinic-footer-contact">
        <p className="clinic-footer-label">Agenda tu cita <span>·</span> Cúcuta</p>
        <div className="clinic-footer-phones">
          <a href="tel:+573213570315"><PhoneIcon size={15} /> 321 357 0315</a>
          <a href="tel:+573105742341"><PhoneIcon size={15} /> 310 574 2341</a>
        </div>
        <address>Av. 9E N° 11-89 La Riviera, Cúcuta, Norte de Santander 540003</address>
      </div>
    </footer>
  );
}

import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";

interface Base {
  etiqueta: string;
  /** Error del campo, mostrado junto a la entrada. */
  error?: string;
  ayuda?: ReactNode;
}

function Envoltura({ id, etiqueta, error, ayuda, children, requerido }: Base & { id: string; children: ReactNode; requerido?: boolean }) {
  return (
    <div className={`campo ${error ? "campo--error" : ""}`}>
      <label htmlFor={id}>
        {etiqueta}
        {requerido && <span className="campo__req" aria-hidden="true"> *</span>}
      </label>
      {children}
      {ayuda && <p className="campo__ayuda" id={`${id}-ayuda`}>{ayuda}</p>}
      {error && <p className="campo__error" id={`${id}-error`} role="alert">{error}</p>}
    </div>
  );
}

const descrito = (id: string, error?: string, ayuda?: ReactNode) =>
  [ayuda ? `${id}-ayuda` : "", error ? `${id}-error` : ""].filter(Boolean).join(" ") || undefined;

export function Entrada({ etiqueta, error, ayuda, ...rest }: Base & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return (
    <Envoltura id={id} etiqueta={etiqueta} error={error} ayuda={ayuda} requerido={rest.required}>
      <input id={id} aria-invalid={!!error} aria-describedby={descrito(id, error, ayuda)} {...rest} />
    </Envoltura>
  );
}

export function AreaTexto({ etiqueta, error, ayuda, ...rest }: Base & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId();
  return (
    <Envoltura id={id} etiqueta={etiqueta} error={error} ayuda={ayuda} requerido={rest.required}>
      <textarea id={id} rows={4} aria-invalid={!!error} aria-describedby={descrito(id, error, ayuda)} {...rest} />
    </Envoltura>
  );
}

export function Seleccion({
  etiqueta,
  error,
  ayuda,
  opciones,
  placeholder,
  ...rest
}: Base & SelectHTMLAttributes<HTMLSelectElement> & { opciones: { valor: string | number; texto: string }[]; placeholder?: string }) {
  const id = useId();
  return (
    <Envoltura id={id} etiqueta={etiqueta} error={error} ayuda={ayuda} requerido={rest.required}>
      <select id={id} aria-invalid={!!error} aria-describedby={descrito(id, error, ayuda)} {...rest}>
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {opciones.map((o) => (
          <option key={o.valor} value={o.valor}>
            {o.texto}
          </option>
        ))}
      </select>
    </Envoltura>
  );
}

export function Casilla({ etiqueta, error, ...rest }: { etiqueta: ReactNode; error?: string } & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return (
    <div className={`campo campo--casilla ${error ? "campo--error" : ""}`}>
      <input id={id} type="checkbox" aria-invalid={!!error} aria-describedby={error ? `${id}-error` : undefined} {...rest} />
      <label htmlFor={id}>{etiqueta}</label>
      {error && <p className="campo__error" id={`${id}-error`} role="alert">{error}</p>}
    </div>
  );
}

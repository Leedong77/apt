import { FLAGS } from "../utils/flags";

function Flags({ keys }) {
  return (
    <>
      {keys.map((key) => (
        <span key={key} className={"badge badge-" + key} title={FLAGS[key].help}>
          {FLAGS[key].label}
        </span>
      ))}
    </>
  );
}

export default Flags;
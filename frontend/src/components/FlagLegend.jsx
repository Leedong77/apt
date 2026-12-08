import { FLAGS } from "../utils/flags";

function FlagLegend({ keys }) {
  return (
    <ul className="legend">
      {keys.map((key) => (
        <li key={key}>
          <span className={"badge badge-" + key}>{FLAGS[key].label}</span>
          {FLAGS[key].help}
        </li>
      ))}
    </ul>
  );
}

export default FlagLegend;
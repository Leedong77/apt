import { FLAGS } from "../utils/flags";

// 거래 표시 묶음. keys(표시 이름 배열)를 받아 작은 딱지로 보여줍니다.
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
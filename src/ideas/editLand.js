// 案35：横向きのスマホでデッキを直す時は、左にデッキ・右にカード探しを並べる（前はカード探しが画面をうめて、デッキのカードが見えなかった）
export const EDIT_LAND_CSS =
  "@media (max-height:500px) and (min-width:640px){" +
  ".dmEd35{display:grid!important;grid-template-columns:minmax(0,1fr) minmax(0,44%);grid-auto-rows:auto;grid-template-rows:auto minmax(0,1fr)}" +
  ".dmEd35>*{grid-column:1/3}.dmEd35>.dmEd35b{grid-column:1;grid-row:2/9;min-height:0}.dmEd35>.dmEd35t{grid-column:2;grid-row:2/9;border-top:none!important;display:flex;flex-direction:column;justify-content:flex-end;min-width:0}" +
  ".dmEd35t>[data-fp35]{bottom:64px!important;max-height:calc(var(--vh,1vh) * 100 - 140px)!important}" +
  "}";

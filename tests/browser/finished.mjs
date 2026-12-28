// Somebody who has been through the whole story, and through the door behind the pet shop.
const flags = (s) => Object.fromEntries(s.split(" ").map((k) => [k, true]));
export const KEY = "bjorkgame.pote-og-magi.v2";
export const finished = {
  version: 2,
  name: "Robot",
  done: flags(
    "prologue rug brush outside hill jul gave_1 gave_2 gave_3 gave_4 gave_5 gave_6 gave_7 blink hjerte bamse clue_heart post_box seen_forest for_met " +
      "for_nuts for_helped bubble_told home_told seen_meadow mea_met mea_helped power_super rig_busk rig_stol rig_knap rig_told seen_beach bea_met clue_toes " +
      "bea_helped bob_met power_glide fart_by inspected mail_nat seen_bog bog_met bog_helped prut_met power_prut seen_mountain mou_met fire_lit mou_helped " +
      "fnug_met power_snow gate_told gate_open seen_dark stones horn_met horn_home_flown home_horn robbed giant_up sneeze reunited epilogue after_told " +
      "bush_told free_told gate_shut hq_in",
  ),
  friends: flags("muffin mos sol boble prut fnug horn"),
};

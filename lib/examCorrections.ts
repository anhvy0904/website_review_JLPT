import type { ExamDetail, ExamQuestion } from './types';
import { getHanViet } from './hanviet';

// A batch of grammar questions inherited the explanations of vocabulary
// questions with the same number. Keep feedback indexed by question AND option.
type Reasons = [string, string, string, string];
const grammar: Record<string, Reasons> = {
  '02-001': ['Dùng khi khẩn khoản nhờ ai đó.', 'どうも đi với ようだ để suy đoán từ dấu hiệu trời tối.', 'Dùng để hỏi nguyên nhân.', 'Diễn đạt sự nhất quyết hoặc điều không thể tránh khỏi.'],
  '02-002': ['こと biến cả cụm động từ thành danh từ để nêu điều quan trọng trong mẫu AはBことだ.', 'のだ dùng để giải thích, không hoàn thành định nghĩa ở đây.', 'ものだ thường nêu lẽ thường hoặc cảm xúc.', '場合 chỉ một trường hợp hay tình huống.'],
  '02-003': ['Dạng ngoại động từ nói về hành động tắt đèn.', 'Đèn đã tắt thì không phù hợp với việc quên tắt.', 'Đây là hành động đã tắt đèn.', '消える là tự động từ. Khi về nhà, người nói thấy đèn vẫn chưa tắt.'],
  '02-004': ['Thể ý chí diễn đạt quyết định của người nói.', 'つもり cho biết đã có dự định.', 'もしかすると kết hợp với かもしれない để nêu khả năng sau này sẽ sống ở nước ngoài.', 'Diễn đạt sự cho phép hoặc chấp nhận.'],
  '02-005': ['Hiện tại không phù hợp với hồi ức tuổi thơ.', 'Diễn đạt việc ban đầu không định chơi.', 'たくてたまらなかった diễn tả hồi nhỏ rất muốn ra ngoài chơi.', 'Diễn tả người khác không tỏ ý muốn chơi.'],
  '02-006': ['なんて thường kèm sắc thái đánh giá.', 'との thường dẫn thông tin được thuật lại.', 'といった thường đưa ra ví dụ tiêu biểu.', 'という nối tên riêng với danh từ 名前 để nói đó là tên gì.'],
  '02-007': ['伺う là cách hỏi khiêm nhường. てもいいでしょうか dùng để xin phép thầy.', 'Dạng bị động không diễn đạt việc xin phép tự mình hỏi.', 'Dạng sai khiến khiến câu thành xin phép cho ai đó hỏi.', 'Dạng bị động sai khiến có nghĩa bị buộc phải hỏi.'],
  '02-008': ['Đây là lời nhân viên đề nghị mình sẽ cầm giúp.', 'お + gốc động từ + ください là lời mời khách tự lấy tài liệu.', 'Đây là câu trần thuật tôn kính, thiếu ý mời.', 'Không ghép します vào mẫu yêu cầu tôn kính お〜ください.'],
  '02-009': ['なくて nối nguyên nhân có thật với hệ quả. Không có nước uống nên rất khổ.', 'ないと đặt giả thiết nếu không uống được.', 'なければ đặt điều kiện, trong khi người nói đang kể chuyện đã xảy ra.', 'なかったら diễn đạt giả thiết, không nêu nguyên nhân của sự việc đã kể.'],
  '02-010': ['Có thể nhập viện khác với không cần nhập viện.', 'なくてもよくなった cho biết sau khi xét nghiệm thì không cần nhập viện nữa.', 'Nghĩa là giờ lại phải nhập viện.', 'Diễn đạt bị cấm nhập viện.'],
  '02-011': ['Nếu con muốn ăn thì người mẹ không nhờ bố ăn hộ.', 'Diễn tả không có cách nào để ăn.', 'Dạng này không diễn đạt dự đoán con sẽ không ăn.', 'そうもない diễn đạt nhận định rằng con có vẻ sẽ không ăn món này.'],
  '02-012': ['くれる lấy người giúp làm chủ thể, không hợp với cách dùng に ở đây.', 'はずだ nói về dự đoán, không phải lời tự nhủ nên làm gì.', '先輩に教えてもらう là nhờ người đi trước chỉ cho. ほうがいい nêu cách nên làm.', 'もらえるはずだ diễn đạt kỳ vọng sẽ được chỉ bảo.'],
  '02-013': ['しまいとする nghĩa là cố tránh làm, không phù hợp với mạch khuyên bảo ở đây.', 'ようとしない nhấn mạnh dù được khuyên, người đó vẫn không chịu học tiếp.', 'Có ý định học đại học trái với dự định đi làm.', 'てはいけない có nghĩa là bị cấm.'],
  '03-001': ['だと nêu điều kiện thông thường.', 'から chỉ điểm bắt đầu hoặc lý do.', 'でも nhấn mạnh ngay cả vào mùa hè vẫn có tuyết.', 'しか đòi hỏi dạng phủ định phía sau.'],
  '03-002': ['まったく thường đi với phủ định hoặc đánh giá mạnh.', 'なかなか thường đi với phủ định khi nói mãi vẫn chưa làm được.', 'つい chỉ việc lỡ làm hoặc vừa mới xảy ra.', 'やっと cho biết phải xếp hàng rất lâu cuối cùng mới mua được vé.'],
  '03-003': ['Trước khi ăn dùng 食べる前に, không dùng dạng đang ăn ở đây.', 'ないうちに cho biết bánh đã hết trước khi người nói kịp ăn dù chỉ một cái.', 'Đây là điều kiện nếu không ăn.', 'Dạng sai khiến có nghĩa không cho người khác ăn.'],
  '03-004': ['会えなかった là phủ định quá khứ của thể khả năng. Vì nhầm chỗ hẹn nên không gặp được nhau.', 'Không muốn gặp khác với lỡ hẹn.', 'Chưa gặp không diễn tả lần hẹn bất thành trong quá khứ.', 'Diễn tả việc không chịu gặp.'],
  '03-005': ['なろうと mang nghĩa dù có đến giờ đó.', 'なら nêu giả định, không tự nhiên khi chỉ mốc giờ sắp tới.', 'ても có nghĩa dù đã đến giờ đó.', 'たら đánh dấu thời điểm bố sẽ về, khi đồng hồ điểm bảy giờ.'],
  '03-006': ['出られる cho biết có thể tham gia. ことになる diễn đạt kết quả được lớp chọn.', 'Đây là lời xin phép, không diễn tả kết quả được chọn.', 'ことにする nghiêng về tự quyết định hoặc giả định.', 'Dạng bị ép quyết định không phù hợp với niềm vui được chọn.'],
  '03-007': ['驚いて nói về bản thân ngạc nhiên.', '驚こう không có tác động lên bố mẹ.', '驚かせる là làm ai bất ngờ. Thể ý chí đi với と思って để nêu ý định.', 'Dạng từ điển đi với と思う thường chỉ nhận định, ở đây cần ý định.'],
  '03-008': ['電話をいただく là cách nói khiêm nhường của bên nhận cuộc gọi.', 'くださる đặt người gọi làm chủ thể, không hợp với から trong câu.', 'さしあげる dùng khi người nói gọi cho đối phương.', 'してもらう không phù hợp mức độ trang trọng của cuộc gọi công việc.'],
  '03-009': ['ばかり nghĩa là vừa mới làm xong.', 'はずだった nói về dự tính trước đây đã không thành vì bão.', 'ものだった thường diễn tả thói quen trong quá khứ.', 'ようとしなかった diễn đạt không chịu làm.'],
  '03-010': ['みたいに thường diễn tả sự tương tự.', 'たいと dẫn lại mong muốn ăn của ai đó.', 'ように言われる dùng để thuật lại lời dặn của mẹ phải ăn sáng.', 'らしく không dùng để thuật lại lời dặn này.'],
  '03-011': ['と đứng sau động từ dạng thường để chỉ điều kiện.', 'なら nêu giả thiết, không tạo mẫu tăng tiến.', 'くらい chỉ mức độ ước chừng.', 'ば〜ほど kết hợp hai lần cùng động từ để diễn đạt càng học càng thấy khó.'],
  '03-012': ['拝見する là mình xem thứ của người khác.', 'お見せする là cách khiêm nhường khi cho cấp trên xem. たい diễn tả mong muốn của nhân viên.', 'ご覧になる nâng người xem, sai vai trong câu.', 'お見せになる nâng người cho xem, trong khi đây là hành động của nhân viên.'],
  '03-013': ['だけなら giới hạn điều kiện vào một việc.', 'ことから thường nêu căn cứ hoặc nguyên nhân.', 'わけでは thường cần phần phủ định phía sau.', 'までには nói về cả chặng đường vất vả trước khi nhóm tạo ra sản phẩm thành công.'],
};

// Move grammatical material outside the highlight without changing the sentence.
const boundaries: Record<string, [string, string]> = {
  'n3-best-moshi-02-voc-014': ['__みんなでいわった__', 'みんなで__いわった__'],
  kr_18: ['【完全に】', '【完全】に'], kr_19: ['【最初に】', '【最初】に'],
  kw_05: ['【やいたり】', '【やいた】り'], kw_06: ['【まがると】', '【まがる】と'],
  kw_40: ['【ひつような】', '【ひつよう】な'], kw_45: ['【はこの】', '【はこ】の'],
};
const affixes: Record<string, [string, string, string]> = {
  kr_15: ['お', '', 'Đọc cả tiền tố お trong お祭り.'],
  kr_35: ['', 'たら', '投げる chia sang dạng điều kiện là 投げたら（なげたら）.'],
  kr_47: ['', 'いる', '追う chia thành 追って rồi thêm いる để diễn tả hành động đang diễn ra.'],
};

export function reviewQuestion(q: ExamQuestion): ExamQuestion {
  // Reconcile old, manually written annotations with the same contextual
  // dictionary used by the flashcards. Leave plain Vietnamese prose alone.
  const align = (text: string) => text.replace(
    /([一-龯々][一-龯ぁ-ん々]*)(」?\s*[（(\[](?:[ぁ-ん]+ - )?)([A-ZÀ-Ỹ ]{2,})(?=[\]）):])/g,
    (all, word, separator, label) => {
      const hv = getHanViet(word);
      return hv && !/[一-龯]/.test(hv) && label === label.toUpperCase() &&
        hv.split(' ').length === label.split(' ').length ? word + separator + hv : all;
    },
  );
  const key = /^n3-best-moshi-(0[23])-gr-(\d{3})$/.exec(q.id);
  const reasons = key && grammar[key[1] + '-' + key[2]];
  if (reasons && q.correctOptionId) {
    const correct = reasons[Number(q.correctOptionId) - 1];
    const explanation = { ...q.explanation, vocabulary: [],
      summaryVi: 'Đáp án ' + q.correctOptionId, correctReasonVi: correct,
      optionReasonsVi: Object.fromEntries(q.options.map(o => [o.id, reasons[Number(o.id) - 1]])),
      grammarPoints: q.explanation.grammarPoints?.map(g => ({
        ...g, meaningVi: correct, exampleJa: g.exampleJa?.replace(/（\s*）/, q.options.find(o => o.id === q.correctOptionId)!.text),
      })),
    };
    return { ...q, explanation };
  }
  if (q.id === 'n3-best-moshi-02-voc-010') {
    return { ...q, options: q.options.map(o => o.id === q.correctOptionId ? { ...o, text: '易しい' } : o) };
  }
  const change = boundaries[q.id];
  if (change) {
    const questionText = q.questionText.replace(...change);
    if (q.id === 'kw_05') return { ...q, questionText, explanation: { ...q.explanation,
      summaryVi: 'やいた viết là 焼いた. Thêm り sau phần gạch chân để tạo mẫu 焼いたりします.' } };
    return { ...q, questionText };
  }
  const affix = affixes[q.id];
  if (!affix) {
    const e = q.explanation;
    if (!e?.optionReasonsVi) return q;
    return { ...q, explanation: { ...e, summaryVi: align(e.summaryVi), correctReasonVi: align(e.correctReasonVi),
      optionReasonsVi: Object.fromEntries(Object.entries(e.optionReasonsVi).map(([id, text]) => [id, align(text)])) } };
  }
  const [prefix, suffix, summaryVi] = affix;
  if (q.explanation.summaryVi === summaryVi) return q;
  const options = q.options.map(o => ({ ...o, text: prefix + o.text + suffix }));
  return { ...q, options, explanation: { ...q.explanation, summaryVi,
    optionReasonsVi: Object.fromEntries(options.map(o => [o.id, o.id === q.correctOptionId
      ? o.text + ' là cách đọc đủ phần được đánh dấu.' : o.text + ' không khớp với động từ hoặc danh từ trong câu.'])) } };
}

export function reviewExam(exam: ExamDetail): ExamDetail {
  if (exam.status !== 'published') return exam;
  return { ...exam, questions: exam.questions.map(reviewQuestion) };
}

import React from 'react';
import { RotateCcw, Star } from 'lucide-react';
import { MissionStats } from '../types/game';

interface ResultModalProps {
  won: boolean;
  stats: MissionStats;
  onRestart: () => void;
}

export const ResultModal: React.FC<ResultModalProps> = ({ won, stats, onRestart }) => {
  const mins = Math.floor(stats.elapsedTime / 60);
  const secs = Math.floor(stats.elapsedTime % 60);
  const timeFormatted = `${mins}:${secs.toString().padStart(2, '0')}`;

  // Stealth rating calculation
  let stars = 1;
  let ratingTitle = 'ناجي بالصدفة';
  let ratingDesc = 'فريق الأمامير وصل بالدهب، بس المعسكر كله سمع بيكم!';
  if (won) {
    if (stats.alarmsTriggered === 0 && stats.shotsFired <= 1) {
      stars = 3;
      ratingTitle = 'شبح الصحراء';
      ratingDesc = 'تسلل نضيف ومثالي لفريق الأمامير من غير ولا إنذار واحد!';
    } else if (stats.alarmsTriggered <= 1) {
      stars = 2;
      ratingTitle = 'تكتيكي محترف';
      ratingDesc = 'عملية ناجحة لفريق الأمامير بحرفنة عالية وسيطرة على الموقف.';
    }
  }

  return (
    <div className="absolute inset-0 z-40 bg-[#140B08]/92 backdrop-blur-md flex items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-2xl bg-[#24140E] border border-[#F4A261]/30 p-5 shadow-2xl flex flex-col gap-4 text-center">
        <div>
          <div className={`text-xs font-bold mb-1 ${won ? 'text-[#8AB17D]' : 'text-[#EF233C]'}`}>
            {won ? 'فريق الأمامير نجح في المهمة' : 'تعثر فريق الأمامير'}
          </div>
          <h2 className="font-display text-2xl font-extrabold text-[#FDF0D5]">
            {won ? 'الأمامير رجّعوا الدهب!' : 'اتكشفنا ووقع بطل!'}
          </h2>
          <p className="text-sm text-[#FDF0D5]/80 mt-1.5 leading-relaxed">
            {won
              ? ratingDesc
              : `${stats.lostHeroName || 'أحد أبطال الأمامير'} وقع في كمين العصابة. ارجعوا خططوا بهدوء واستغلوا الشجر والتسلل.`}
          </p>
        </div>

        {won && (
          <div className="py-3 px-4 rounded-xl bg-[#1A0E0A] border border-[#E9C46A]/25 flex flex-col items-center gap-1.5">
            <div className="flex items-center gap-1.5">
              {[1, 2, 3].map((idx) => (
                <Star
                  key={idx}
                  className={`w-7 h-7 ${
                    idx <= stars ? 'text-[#E9C46A] fill-[#E9C46A]' : 'text-[#FDF0D5]/20'
                  }`}
                />
              ))}
            </div>
            <div className="text-base font-extrabold text-[#E9C46A]">تقييم التسلل: {ratingTitle}</div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2 text-right">
          <div className="p-2.5 rounded-xl bg-[#1A0E0A] border border-[#F4A261]/15">
            <div className="text-[11px] text-[#FDF0D5]/60">الوقت المستغرق</div>
            <div className="text-base font-bold tabular-nums text-[#FDF0D5] mt-0.5">{timeFormatted}</div>
          </div>
          <div className="p-2.5 rounded-xl bg-[#1A0E0A] border border-[#F4A261]/15">
            <div className="text-[11px] text-[#FDF0D5]/60">إنذارات اتفعلت</div>
            <div className="text-base font-bold tabular-nums text-[#FDF0D5] mt-0.5">{stats.alarmsTriggered}</div>
          </div>
          <div className="p-2.5 rounded-xl bg-[#1A0E0A] border border-[#F4A261]/15">
            <div className="text-[11px] text-[#FDF0D5]/60">حراس اتعطلوا</div>
            <div className="text-base font-bold tabular-nums text-[#FDF0D5] mt-0.5">{stats.outlawsNeutralized}</div>
          </div>
          <div className="p-2.5 rounded-xl bg-[#1A0E0A] border border-[#F4A261]/15">
            <div className="text-[11px] text-[#FDF0D5]/60">جثث اتخبت</div>
            <div className="text-base font-bold tabular-nums text-[#FDF0D5] mt-0.5">{stats.bodiesHidden}</div>
          </div>
        </div>

        <button
          type="button"
          onClick={onRestart}
          className="w-full min-h-[48px] rounded-xl bg-[#E76F51] hover:bg-[#F4A261] text-[#140B08] font-display font-extrabold text-base flex items-center justify-center gap-2 active:scale-[0.98] transition-all"
        >
          <RotateCcw className="w-4 h-4" />
          <span>{won ? 'إعادة المهمة' : 'إعادة المحاولة'}</span>
        </button>
      </div>
    </div>
  );
};

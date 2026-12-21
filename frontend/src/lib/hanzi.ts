export const starters = [
  ['中','zhōng','ở giữa'], ['人','rén','người'], ['大','dà','lớn'], ['天','tiān','trời, ngày'],
  ['日','rì','mặt trời, ngày'], ['月','yuè','mặt trăng, tháng'], ['山','shān','núi'], ['水','shuǐ','nước'],
  ['火','huǒ','lửa'], ['木','mù','gỗ, cây'], ['心','xīn','trái tim'], ['好','hǎo','tốt, hay'],
  ['学','xué','học'], ['书','shū','sách'], ['爱','ài','yêu'], ['家','jiā','nhà, gia đình'],
  ['你','nǐ','bạn'], ['我','wǒ','tôi'], ['笑','xiào','cười'], ['花','huā','hoa'], ['友','yǒu','bạn bè'],
  ['一','yī','một'], ['二','èr','hai'], ['三','sān','ba'], ['十','shí','mười'], ['口','kǒu','miệng'],
  ['田','tián','ruộng'], ['方','fāng','phương, hướng'], ['写','xiě','viết'], ['汉','hàn','Hán'],
  ['字','zì','chữ'], ['明','míng','sáng'], ['安','ān','bình yên'], ['林','lín','rừng'],
]
export function daily(date: Date) {
  const day = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000
  return starters[day % starters.length]
}
export function characters(text: string) {
  return Array.from(new Set(text.match(/\p{Script=Han}/gu))).slice(0, 24)
}
export const writingUrl = (text: string) => '/luyen-viet?chu=' + encodeURIComponent(characters(text).join(''))
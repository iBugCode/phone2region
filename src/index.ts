import * as fs from 'fs';
import * as path from 'path';

/**
 * 手机号归属地查询结果
 */
export interface PhoneInfo {
  /** 手机号码 */
  phone: number | string;
  /** 运营商 */
  op: string;
  /** 省份 */
  province: string;
  /** 城市 */
  city: string;
  /** 邮政编码 */
  zipCode: string;
  /** 区号 */
  areaCode: string;
}

// 读取二进制数据文件
const buf: Buffer = fs.readFileSync(path.join(__dirname, '../phone.dat'));
const indexOffset: number = buf.readInt32LE(4);
const size: number = (buf.length - indexOffset) / 9;

// 运营商映射表
const opMap: ReadonlyArray<string> = [
  '异常',
  '移动', // 1
  '联通', // 2
  '电信', // 3
  '电信虚拟运营商', // 4
  '联通虚拟运营商', // 5
  '移动虚拟运营商' // 6
];

/**
 * 格式化查询结果
 * @param phone - 原始手机号
 * @param opType - 运营商类型索引
 * @param content - 归属地信息字符串
 * @returns 格式化后的手机号信息
 */
function formatResult(
  phone: number | string,
  opType: number,
  content: string | null
): PhoneInfo {
  const arr: string[] = (content || '||||').split('|');

  // 清理每个字段，去除空字符后的内容
  const cleanField = (field: string): string => {
    const nullIndex = field.indexOf('\0');
    return nullIndex >= 0 ? field.substring(0, nullIndex) : field;
  };

  return {
    phone,
    op: opMap[opType] || '异常',
    province: cleanField(arr[0] || ''),
    city: cleanField(arr[1] || ''),
    zipCode: cleanField(arr[2] || ''),
    areaCode: cleanField(arr[3] || '')
  };
}

/**
 * 查询手机号归属地
 * @param phoneOrigin - 手机号码（支持数字或字符串）
 * @returns 手机号归属地信息，如果未找到则返回异常信息
 */
function find(phoneOrigin: number | string): PhoneInfo {
  const phone: number = parseInt((phoneOrigin + '').substring(0, 7), 10);
  let left: number = 0;
  let right: number = size - 1;

  while (left <= right) {
    const pos: number = Math.floor((right + left) / 2);
    const index: number = buf.readInt32LE(indexOffset + pos * 9);

    if (index < phone) {
      if (left === pos) {
        return formatResult(phoneOrigin, 0, null);
      }
      left = pos;
    } else if (index > phone) {
      if (right === pos) {
        return formatResult(phoneOrigin, 0, null);
      }
      right = pos;
    } else {
      // 匹配成功
      const infoOffset: number = buf.readInt32LE(indexOffset + pos * 9 + 4);
      const phoneType: number = buf.readInt8(indexOffset + pos * 9 + 8);
      const content: Buffer = buf.subarray(infoOffset, infoOffset + 100);

      let endIdx: number = 0;
      while (endIdx < 100 && content[endIdx] !== 0x0a) { // 0x0a 是换行符 '\n'
        endIdx++;
      }

      return formatResult(phoneOrigin, phoneType, content.toString('utf8', 0, endIdx));
    }
  }

  // 如果循环结束仍未找到，返回异常
  return formatResult(phoneOrigin, 0, null);
}

export default find;
export { find };

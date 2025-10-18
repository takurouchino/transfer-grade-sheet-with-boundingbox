# バウンディングボックス位置ずれの修正方法

## 現状の問題

バウンディングボックスが表示されるが、位置が大きくずれている。

## 考えられる原因

### 1. Gemini APIの座標系の問題
- APIが返す正規化座標（0.0～1.0）の基準が予想と異なる可能性
- PDFの場合、余白や座標系の違いが影響

### 2. 座標原点の違い
- 画像: 左上が原点 (0, 0)
- PDF: 左下が原点の可能性

### 3. 画像変換時の問題
- PDFからPNGへの変換時にサイズや余白が変わる

## 修正方法

### 方法1: 座標のオフセット調整（簡易対応）

`components/ocr/bounding-box-overlay.tsx`で座標を調整：

```typescript
// オフセットとスケール調整
const adjustedX = x * 1.0 + 0.0;  // スケール調整とオフセット
const adjustedY = y * 1.0 + 0.0;
const adjustedWidth = width * 1.0;
const adjustedHeight = height * 1.0;

style={{
  left: `${adjustedX * 100}%`,
  top: `${adjustedY * 100}%`,
  width: `${adjustedWidth * 100}%`,
  height: `${adjustedHeight * 100}%`,
}}
```

**試行錯誤の手順**:
1. まず`y`のオフセットを調整（例: `y * 1.0 - 0.1`）
2. 次に`x`のオフセットを調整
3. スケール調整が必要な場合は係数を変更

### 方法2: Y軸反転の確認

PDFの座標系が下から上の場合：

```typescript
const adjustedY = 1.0 - (y + height);  // Y軸を反転

style={{
  left: `${x * 100}%`,
  top: `${adjustedY * 100}%`,
  width: `${width * 100}%`,
  height: `${height * 100}%`,
}}
```

### 方法3: プロンプト改善

`lib/ai/dynamic-ocr-prompt-generator.ts`のバウンディングボックス説明を詳細化：

```typescript
**座標の定義**:
- x: 左上隅のX座標（画像の左端を0.0、右端を1.0とした比率）
- y: 左上隅のY座標（画像の上端を0.0、下端を1.0とした比率）
- width: ボックスの幅（画像幅に対する比率）
- height: ボックスの高さ（画像高さに対する比率）

**重要**: 座標は画像の実際の表示領域全体（余白含む）に対する比率です。
PDFの場合は、ページ全体（余白含む）を基準にしてください。
```

### 方法4: デバッグ情報の追加

実際の座標値をコンソールに出力して確認：

```typescript
console.log('バウンディングボックス座標:', {
  field: item.field_name,
  raw: item.bounding_box,
  adjusted: {
    x: x * 100 + '%',
    y: y * 100 + '%',
    width: width * 100 + '%',
    height: height * 100 + '%'
  }
});
```

### 方法5: 調整可能なパラメーター追加

ユーザーが手動で調整できるUIを追加：

```typescript
interface BoundingBoxOverlayProps {
  // ...
  offsetX?: number;  // X軸オフセット（デフォルト: 0）
  offsetY?: number;  // Y軸オフセット（デフォルト: 0）
  scaleX?: number;   // X軸スケール（デフォルト: 1.0）
  scaleY?: number;   // Y軸スケール（デフォルト: 1.0）
}
```

## 推奨アプローチ

1. **まず方法4**でデバッグ情報を確認
2. 座標値を見て、**方法2**（Y軸反転）を試す
3. それでもずれる場合は**方法1**でオフセット調整
4. 根本的に解決しない場合は**方法3**でプロンプト改善

## テスト方法

1. 実際のOCR処理を実行
2. ブラウザのコンソールで座標値を確認
3. 画像上のバウンディングボックスと実際のテキスト位置を比較
4. ずれの傾向（上にずれる、下にずれる、左にずれる等）を記録
5. 調整値を決定

## 次のステップ

実際のOCR処理結果を確認し、上記の方法を順番に試してください。



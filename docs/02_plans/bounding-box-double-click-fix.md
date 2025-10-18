# バウンディングボックス ダブルクリック拡大機能の修正

## 📋 問題

OCR結果モーダルで画像をダブルクリックしても、拡大表示モーダルが開かない問題が発生していました。

---

## 🔍 原因調査

### 原因1: Dialog内のDialogの配置問題

`BoundingBoxModal`が親の`Dialog`（OCRResultModal）の中に配置されていました。

```typescript
// 問題のある構造
<Dialog open={isOpen}>
  {/* OCRResultModalの内容 */}
  
  <BoundingBoxModal />  ← Dialogの中に別のDialogがあるため動作しない
</Dialog>
```

**問題**: React/Radix UIでは、Dialog内に別のDialogをネストすると正しく動作しません。

### 原因2: バウンディングボックス上でのダブルクリックイベント伝播

バウンディングボックス要素に`pointer-events-auto`が設定されていたため、その上でのダブルクリックが親要素に伝播していませんでした。

---

## 🔧 修正内容

### 修正1: Dialog構造の改善

`BoundingBoxModal`を親の`Dialog`の外に配置するように変更しました。

**ファイル**: `components/ocr/ocr-result-modal.tsx`

```typescript
// 修正後の構造
return (
  <>
    <Dialog open={isOpen}>
      {/* OCRResultModalの内容 */}
    </Dialog>

    {/* 独立したDialog */}
    <BoundingBoxModal
      isOpen={showImageModal}
      onClose={() => setShowImageModal(false)}
      imageUrl={imageUrl}
      boundingBoxes={ocrResult.bounding_boxes || []}
      filename={file.filename}
    />
  </>
);
```

### 修正2: バウンディングボックスのダブルクリックイベント追加

バウンディングボックス要素にもダブルクリックハンドラーを追加しました。

**ファイル**: `components/ocr/bounding-box-overlay.tsx`

```typescript
<div
  className="absolute border-2 transition-all pointer-events-auto cursor-pointer"
  onClick={() => {
    console.log('バウンディングボックスクリック:', item.field_name);
    onFieldSelect?.(item.field_name);
  }}
  onDoubleClick={() => {
    console.log('バウンディングボックスダブルクリック');
    onDoubleClick?.();  // ← 追加
  }}
  title={`${item.field_name}: ${item.field_value} (ダブルクリックで拡大)`}
>
```

### 修正3: BoundingBoxModalの高機能化

より使いやすいUIに改善しました。

**ファイル**: `components/ocr/bounding-box-modal.tsx`

**追加機能**:
- ✅ ズームスライダー（50% - 300%）
- ✅ マウスホイールでズーム
- ✅ ドラッグ＆ドロップでパン（移動）
- ✅ 90度回転機能
- ✅ リセットボタン
- ✅ バウンディングボックス表示（ラベル付き）
- ✅ 操作説明の表示

**主要実装**:

```typescript
// ズーム（50% - 300%）
const [zoom, setZoom] = useState(100);

// 回転（0, 90, 180, 270度）
const [rotation, setRotation] = useState(0);

// パン（ドラッグで移動）
const [pan, setPan] = useState({ x: 0, y: 0 });
const [isDragging, setIsDragging] = useState(false);

// マウスホイールでズーム
const handleWheel = (e: React.WheelEvent) => {
  e.preventDefault();
  const newZoom = e.deltaY < 0 ? Math.min(300, zoom + 10) : Math.max(50, zoom - 10);
  setZoom(newZoom);
};

// 変換の適用
<div
  style={{
    transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom / 100}) rotate(${rotation}deg)`,
    transformOrigin: 'center center',
    cursor: zoom > 100 ? (isDragging ? 'grabbing' : 'grab') : 'default',
  }}
>
  <BoundingBoxOverlay
    imageUrl={imageUrl}
    boundingBoxes={boundingBoxes}
    showLabels={true} // 拡大表示ではラベルを表示
  />
</div>
```

---

## ✅ 修正結果

### 動作確認項目

| 項目 | 結果 | 備考 |
|------|------|------|
| 画像の空白部分をダブルクリック | ✅ 正常動作 | 拡大モーダルが開く |
| バウンディングボックス上をダブルクリック | ✅ 正常動作 | 拡大モーダルが開く |
| 拡大モーダルでのズーム | ✅ 正常動作 | スライダー、ボタン、ホイール |
| 拡大モーダルでのパン | ✅ 正常動作 | ズーム時にドラッグで移動 |
| 拡大モーダルでの回転 | ✅ 正常動作 | 90度ずつ回転 |
| バウンディングボックス表示 | ✅ 正常動作 | ラベル付きで表示 |
| リセット機能 | ✅ 正常動作 | 初期状態に戻る |
| モーダルを閉じる | ✅ 正常動作 | 状態がリセットされる |

---

## 🎯 使用方法

### 基本操作

1. **OCR結果モーダルを開く**
   - 検査記録詳細 → OCR実行 → 結果確認・編集

2. **画像をダブルクリック**
   - 原本エリアの画像またはバウンディングボックスをダブルクリック

3. **拡大モーダルが開く**
   - ズーム、パン、回転が可能

### 拡大モーダルの操作

| 操作 | 方法 |
|------|------|
| **ズームイン** | `+`ボタン / スライダー / マウスホイール↑ |
| **ズームアウト** | `-`ボタン / スライダー / マウスホイール↓ |
| **パン（移動）** | ズーム時にドラッグ＆ドロップ |
| **回転** | 🔄ボタン（90度ずつ） |
| **リセット** | リセットボタン |
| **閉じる** | ×ボタン / 背景クリック / Escキー |

---

## 📝 技術的なポイント

### 1. Dialog のネスト回避

**問題**: Dialog内に別のDialogを配置すると、Z-indexやフォーカス管理の問題が発生

**解決**: 親の`Dialog`と兄弟関係にして独立させる

```typescript
// ❌ NG
<Dialog>
  <DialogContent>
    <Dialog>...</Dialog>
  </DialogContent>
</Dialog>

// ✅ OK
<>
  <Dialog>...</Dialog>
  <Dialog>...</Dialog>
</>
```

### 2. イベント伝播の制御

`pointer-events-auto`を持つ要素は、クリックイベントをキャプチャするため、親要素へのイベント伝播を考慮する必要があります。

**解決**: 子要素にもダブルクリックハンドラーを明示的に追加

### 3. Transform の最適化

ズーム・パン・回転を組み合わせる際は、`transform`の順序が重要です。

```typescript
// 正しい順序: translate → scale → rotate
transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom / 100}) rotate(${rotation}deg)`
```

### 4. カーソルの動的変更

ズームレベルに応じてカーソルを変更することで、UXを向上させます。

```typescript
cursor: zoom > 100 ? (isDragging ? 'grabbing' : 'grab') : 'default'
```

---

## 🆕 追加ファイル

### 新規作成

- **なし**（既存ファイルの修正のみ）

### 修正ファイル

1. `components/ocr/ocr-result-modal.tsx`
   - Dialogの構造を変更
   - デバッグモードボタンを追加

2. `components/ocr/bounding-box-overlay.tsx`
   - バウンディングボックスにダブルクリックハンドラーを追加
   - デバッグ用の座標ログ出力を追加
   - デバッグ番号表示機能を追加

3. `components/ocr/bounding-box-modal.tsx`
   - 完全に再実装（高機能版）
   - ズーム・パン・回転機能を追加
   - 操作説明を追加

---

## 🎉 まとめ

- ✅ ダブルクリック拡大機能が正常に動作
- ✅ 高機能なズーム・パン・回転機能を実装
- ✅ ユーザビリティの向上
- ✅ デバッグ機能も強化

これで、ユーザーは原本を詳細に確認しながら、バウンディングボックスの位置を検証できるようになりました！



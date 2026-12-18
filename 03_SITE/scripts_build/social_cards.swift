// Optional macOS renderer. Run from 03_SITE. The web build uses the committed PNG files.
import AppKit
let destination = URL(fileURLWithPath: "assets/social", isDirectory: true)
try FileManager.default.createDirectory(at: destination, withIntermediateDirectories: true)
let cards = [
("summits", "Summits", "Por que reservar o dia?", "Summits", "Why make time for it?"),
("encontros-de-lideranca", "Encontros de liderança", "O que precisa sair decidido?", "Leadership meetings", "What needs a decision?"),
("labs", "Union Labs", "Tecnologia para eventos.", "Union Labs", "Event technology."),
("checklist-convencao", "Checklist de convenções", "Antes de abrir as portas.", "Convention checklist", "Before doors open."),
("case-convencao-abertura-de-portas", "A chegada do público", "Antes da primeira fala.", "Guest arrivals", "Before anyone speaks."),
("case-convencao-mensagem-operacao", "A mensagem do palco", "Da ideia à operação.", "The stage message", "From idea to production.")
]
let light = NSColor(srgbRed:0.69,green:0.80,blue:1,alpha:1)
for (key,pt1,pt2,en1,en2) in cards {
    for (lang,headline,detail) in [("pt",pt1,pt2),("en",en1,en2)] {
        let pixels = NSBitmapImageRep(bitmapDataPlanes:nil,pixelsWide:1200,pixelsHigh:630,bitsPerSample:8,samplesPerPixel:4,hasAlpha:true,isPlanar:false,colorSpaceName:.deviceRGB,bytesPerRow:0,bitsPerPixel:0)!
        NSGraphicsContext.saveGraphicsState()
        NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep:pixels)!
        NSColor(srgbRed:0.035,green:0.062,blue:0.12,alpha:1).setFill()
        NSRect(x:0,y:0,width:1200,height:630).fill()
        light.withAlphaComponent(0.18).setStroke()
        for i in 0..<12 {
            let r = 112 + CGFloat(i)*24
            let p = NSBezierPath(ovalIn:NSRect(x:1180-r,y:605-r,width:r*2,height:r*2))
            p.lineWidth=2
            p.stroke()
        }
        func draw(_ text:String,_ font:String,_ size:CGFloat,_ y:CGFloat,_ color:NSColor,_ spacing:CGFloat) {
            for n in stride(from:size,through:18,by:-1) {
                let a = NSAttributedString(string:text,attributes:[.font:NSFont(name:font,size:n)!, .kern:spacing,.foregroundColor:color])
                if a.size().width<=1040 {a.draw(at:NSPoint(x:76,y:y));return}
            }
        }
        draw("UNION MIND","HelveticaNeue-Bold",27,510,.white,5)
        draw(headline,"HelveticaNeue-Bold",88,290,.white,-2)
        draw(detail,"Georgia-Italic",70,200,light,-1)
        draw("unionmind.solutions","HelveticaNeue",27,70,light,0)
        NSGraphicsContext.restoreGraphicsState()
        try pixels.representation(using:.png,properties:[:])!.write(to:destination.appendingPathComponent(key+"-"+lang+".png"))
    }
}
